import { Server as HTTPServer } from "http";
import express, { Application, Request, Response } from "express";
import cors from "cors";
import InsightFacade from "../controller/InsightFacade";
import {
	IInsightFacade,
	InsightDatasetKind,
	InsightError,
	NotFoundError,
	ResultTooLargeError,
} from "../controller/IInsightFacade";

export default class Server {
	private readonly VERSION: string = "V2";
	private express: Application;
	private server: HTTPServer | null = null;
	private port: number;
	private insightFacade: IInsightFacade;
	private statusGood: number = 200;
	private statusFailExecution: number = 400;
	private statusNotFound: number = 404;
	private statusTotalFailure = 500;

	constructor(port: number) {
		this.port = port;
		this.express = express();
		this.insightFacade = new InsightFacade();

		this.registerMiddleware();
		this.registerRoutes();
	}

	private registerMiddleware(): void {
		this.express.use(express.json());
		this.express.use(
			express.raw({
				type: "application/*",
				limit: "10mb",
			})
		);
		this.express.use(cors());
	}

	private registerRoutes(): void {
		// POST /dataset/:id/:kind
		this.express.post(`/${this.VERSION}/dataset/:id/:kind`, async (req: Request, res: Response) => {
			const id = req.params.id;
			const kindParam = req.params.kind;

			let kind: InsightDatasetKind;
			if (kindParam === InsightDatasetKind.Sections) {
				kind = InsightDatasetKind.Sections;
			} else if (kindParam === InsightDatasetKind.Rooms) {
				kind = InsightDatasetKind.Rooms;
			} else {
				res.status(this.statusFailExecution).json({ error: "Invalid dataset kind" });
				return;
			}

			// body is a Buffer because of express.raw()
			const content = (req.body as Buffer).toString("base64");

			try {
				const ids = await this.insightFacade.addDataset(id, content, kind);
				res.status(this.statusGood).json({ result: ids });
			} catch (err) {
				if (err instanceof InsightError) {
					res.status(this.statusFailExecution).json({ error: err.message ?? "InsightError" });
				} else {
					console.error("Unexpected error in POST /dataset:", err);
					res.status(this.statusFailExecution).json({ error: "Unknown error while adding dataset" });
				}
			}
		});

		// DELETE /dataset/:id
		this.express.delete(`/${this.VERSION}/dataset/:id`, async (req: Request, res: Response) => {
			const id = req.params.id;

			try {
				const removedId = await this.insightFacade.removeDataset(id);
				res.status(this.statusGood).json({ result: removedId });
			} catch (err) {
				if (err instanceof NotFoundError) {
					res.status(this.statusNotFound).json({ error: err.message ?? "Dataset not found" });
				} else if (err instanceof InsightError) {
					res.status(this.statusFailExecution).json({ error: err.message ?? "InsightError" });
				} else {
					res.status(this.statusFailExecution).json({ error: "Unknown error while removing dataset" });
				}
			}
		});

		// POST /query
		this.express.post(`/${this.VERSION}/query`, async (req: Request, res: Response) => {
			const query = req.body; // already parsed JSON

			try {
				const results = await this.insightFacade.performQuery(query);
				res.status(this.statusGood).json({ result: results });
			} catch (err) {
				if (err instanceof ResultTooLargeError) {
					res.status(this.statusFailExecution).json({ error: err.message ?? "ResultTooLargeError" });
				} else if (err instanceof InsightError) {
					res.status(this.statusFailExecution).json({ error: err.message ?? "InsightError" });
				} else {
					res.status(this.statusFailExecution).json({ error: "Unknown error while performing query" });
				}
			}
		});

		// GET /datasets
		this.express.get(`/${this.VERSION}/datasets`, async (_req: Request, res: Response) => {
			try {
				const datasets = await this.insightFacade.listDatasets();
				res.status(this.statusGood).json({ result: datasets });
			} catch (err) {
				res.status(this.statusFailExecution).json({ error: err });
			}
		});
	}

	public async start(): Promise<void> {
		return new Promise((resolve, reject) => {
			if (this.server !== null) {
				return reject(new Error("Server is already running"));
			}

			this.server = this.express
				.listen(this.port, () => {
					console.info(`Server listening on port ${this.port}`);
					resolve();
				})
				.on("error", (err) => {
					reject(err);
				});
		});
	}

	public async stop(): Promise<void> {
		return new Promise((resolve, reject) => {
			if (!this.server) {
				return resolve();
			}

			this.server.close((err?: Error) => {
				if (err) {
					return reject(err);
				}
				this.server = null;
				resolve();
			});
		});
	}
}

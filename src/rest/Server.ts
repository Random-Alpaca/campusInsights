import http, { Server as HTTPServer } from "http";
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
		this.express.post(`/${this.VERSION}/dataset/:id/:kind`, (req: Request, res: Response): void => {
			(async () => {
				const id = req.params.id;
				const kindParam = req.params.kind;

				let kind: InsightDatasetKind;
				if (kindParam === InsightDatasetKind.Sections) {
					kind = InsightDatasetKind.Sections;
				} else if (kindParam === InsightDatasetKind.Rooms) {
					kind = InsightDatasetKind.Rooms;
				} else {
					res.status(400).json({ error: "Invalid dataset kind" });
					return;
				}

				// body is a Buffer because of express.raw()
				const content = (req.body as Buffer).toString("base64");

				try {
					const ids = await this.insightFacade.addDataset(id, content, kind);
					res.status(200).json({ result: ids });
				} catch (err) {
					if (err instanceof InsightError) {
						res.status(400).json({ error: err.message ?? "InsightError" });
					} else {
						res.status(400).json({ error: "Unknown error while adding dataset" });
					}
				}
			})().catch((err) => {
				// last-resort catch: if something unexpected leaks
				// eslint-disable-next-line no-console
				console.error("Unexpected error in PUT /dataset:", err);
				if (!res.headersSent) {
					res.status(500).json({ error: "Internal server error" });
				}
			});
		});

		// DELETE /dataset/:id
		this.express.delete(`/${this.VERSION}/dataset/:id`, (req: Request, res: Response): void => {
			(async () => {
				const id = req.params.id;

				try {
					const removedId = await this.insightFacade.removeDataset(id);
					res.status(200).json({ result: removedId });
				} catch (err) {
					if (err instanceof NotFoundError) {
						res.status(404).json({ error: err.message ?? "Dataset not found" });
					} else if (err instanceof InsightError) {
						res.status(400).json({ error: err.message ?? "InsightError" });
					} else {
						res.status(400).json({ error: "Unknown error while removing dataset" });
					}
				}
			})().catch((err) => {
				// eslint-disable-next-line no-console
				console.error("Unexpected error in DELETE /dataset:", err);
				if (!res.headersSent) {
					res.status(500).json({ error: "Internal server error" });
				}
			});
		});

		// POST /query
		this.express.post(`/${this.VERSION}/query`, (req: Request, res: Response): void => {
			(async () => {
				const query = req.body; // already parsed JSON

				try {
					const results = await this.insightFacade.performQuery(query);
					res.status(200).json({ result: results });
				} catch (err) {
					if (err instanceof ResultTooLargeError) {
						res.status(400).json({ error: err.message ?? "ResultTooLargeError" });
					} else if (err instanceof InsightError) {
						res.status(400).json({ error: err.message ?? "InsightError" });
					} else {
						res.status(400).json({ error: "Unknown error while performing query" });
					}
				}
			})().catch((err) => {
				// eslint-disable-next-line no-console
				console.error("Unexpected error in POST /query:", err);
				if (!res.headersSent) {
					res.status(500).json({ error: "Internal server error" });
				}
			});
		});

		// GET /datasets
		this.express.get(`/${this.VERSION}/datasets`, (_req: Request, res: Response): void => {
			(async () => {
				try {
					const datasets = await this.insightFacade.listDatasets();
					res.status(200).json({ result: datasets });
				} catch (err) {
					// listDatasets should only fulfill, but just in case:
					res.status(400).json({ error: "Error while listing datasets" });
				}
			})().catch((err) => {
				// eslint-disable-next-line no-console
				console.error("Unexpected error in GET /datasets:", err);
				if (!res.headersSent) {
					res.status(500).json({ error: "Internal server error" });
				}
			});
		});
	}

	public start(): Promise<void> {
		return new Promise((resolve, reject) => {
			if (this.server !== null) {
				return reject(new Error("Server is already running"));
			}

			this.server = this.express
				.listen(this.port, () => {
					// eslint-disable-next-line no-console
					console.info(`Server listening on port ${this.port}`);
					resolve();
				})
				.on("error", (err) => {
					reject(err);
				});
		});
	}

	public stop(): Promise<void> {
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

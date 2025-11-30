import Server from "../../src/rest/Server";
import InsightFacade from "../../src/controller/InsightFacade";
import { expect, use, request } from "chai";
import chaiHttp from "chai-http";
import * as fs from "fs";
import { InsightDatasetKind } from "../../src/controller/IInsightFacade";

describe("Server Integration Tests (User Stories)", function () {
    // Increase timeout to handle dataset processing
    this.timeout(10000);

    let server: Server;
    let SERVER_URL = "http://localhost:4321";

    // Ensure you have these valid zip files in your test/resources folder
    const DATASET_ID = "sections";
    const ZIP_FILE_PATH = "./test/resources/archives/pair.zip"; // Valid dataset
    const EMPTY_ZIP_PATH = "./test/resources/archives/empty.zip"; // Empty zip
    const INVALID_ZIP_PATH = "./test/resources/archives/invalid.zip"; // Missing courses folder

    let zipContent: Buffer;
    let emptyZipContent: Buffer;
    let invalidZipContent: Buffer;

    use(chaiHttp);

    before(async function () {
        server = new Server(4321);
        zipContent = fs.readFileSync(ZIP_FILE_PATH);

        // Optional: Setup dummy invalid files if they don't exist for testing
        try { emptyZipContent = fs.readFileSync(EMPTY_ZIP_PATH); } catch (e) { /* handle missing file */ }
        try { invalidZipContent = fs.readFileSync(INVALID_ZIP_PATH); } catch (e) { /* handle missing file */ }

        try {
            await server.start();
            console.log("Server started successfully");
        } catch (err) {
            console.error("Failed to start server", err);
        }
    });

    after(async function () {
        try {
            await server.stop();
            console.log("Server stopped successfully");
        } catch (err) {
            console.error("Failed to stop server", err);
        }
    });

    beforeEach(function () {
        // Clear datasets before each test to ensure isolation if supported by your facade
        // Or rely on unique IDs per test
    });

    // ========================================================================
    // User Story: Upload a Dataset
    // ========================================================================
    describe("Story: Upload Dataset (POST /dataset/:id/:kind)", function () {

        it("Should successfully add a valid dataset (sections)", async function () {
            const res = await request(SERVER_URL)
                .post(`/V2/dataset/${DATASET_ID}/sections`)
                .send(zipContent)
                .set("Content-Type", "application/x-zip-compressed");

            expect(res.status).to.be.equal(200);
            expect(res.body).to.have.property("result");
            expect(res.body.result).to.include(DATASET_ID);
        });

        it("Should fail (400) when adding a duplicate dataset ID", async function () {
            // Add first time
            await request(SERVER_URL)
                .post(`/V2/dataset/duplicate/sections`)
                .send(zipContent)
                .set("Content-Type", "application/x-zip-compressed");

            // Add second time
            const res = await request(SERVER_URL)
                .post(`/V2/dataset/duplicate/sections`)
                .send(zipContent)
                .set("Content-Type", "application/x-zip-compressed");

            expect(res.status).to.be.equal(400);
            expect(res.body).to.have.property("error");
        });

        it("Should fail (400) when adding a dataset with invalid ID (underscore)", async function () {
            const res = await request(SERVER_URL)
                .post(`/V2/dataset/invalid_id/sections`)
                .send(zipContent)
                .set("Content-Type", "application/x-zip-compressed");

            expect(res.status).to.be.equal(400);
            expect(res.body).to.have.property("error");
        });

        it("Should fail (400) when adding an empty or invalid zip file", async function () {
            if (!emptyZipContent) this.skip();

            const res = await request(SERVER_URL)
                .post(`/V2/dataset/empty/sections`)
                .send(emptyZipContent)
                .set("Content-Type", "application/x-zip-compressed");

            expect(res.status).to.be.equal(400);
            expect(res.body).to.have.property("error");
        });
    });

    // ========================================================================
    // User Story: List Datasets
    // ========================================================================
    describe("Story: List Datasets (GET /datasets)", function () {

        it("Should list all added datasets with correct properties", async function () {
            // Ensure at least one dataset exists
            await request(SERVER_URL)
                .post(`/V2/dataset/listTest/sections`)
                .send(zipContent)
                .set("Content-Type", "application/x-zip-compressed");

            const res = await request(SERVER_URL).get("/V2/datasets");

            expect(res.status).to.be.equal(200);
            expect(res.body).to.have.property("result");
            expect(res.body.result).to.be.an("array");

            const dataset = res.body.result.find((d: any) => d.id === "listTest");
            expect(dataset).to.exist;
            expect(dataset).to.have.property("id", "listTest");
            expect(dataset).to.have.property("kind", "sections");
            expect(dataset).to.have.property("numRows");
            expect(dataset.numRows).to.be.greaterThan(0);
        });
    });

    // ========================================================================
    // User Story: Chart Data (Query)
    // ========================================================================
    describe("Story: Chart Visualization (POST /query)", function () {

        before(async function() {
             // Ensure dataset exists for query
             await request(SERVER_URL)
             .post(`/V2/dataset/${DATASET_ID}/sections`)
             .send(zipContent)
             .set("Content-Type", "application/x-zip-compressed");
        });

        it("Should return correct aggregated data for AvgByYearChart", async function () {
            // This query mimics the structure used in AvgByYearChart.jsx
            const query = {
                WHERE: {
                    AND: [
                        { IS: { [`${DATASET_ID}_dept`]: "cpsc" } },
                        { GT: { [`${DATASET_ID}_year`]: 2010 } }
                    ]
                },
                OPTIONS: {
                    COLUMNS: [`${DATASET_ID}_year`, "yearAvg"],
                    ORDER: `${DATASET_ID}_year`
                },
                TRANSFORMATIONS: {
                    GROUP: [`${DATASET_ID}_year`],
                    APPLY: [{ yearAvg: { AVG: `${DATASET_ID}_avg` } }]
                }
            };

            const res = await request(SERVER_URL)
                .post("/V2/query")
                .send(query);

            expect(res.status).to.be.equal(200);
            expect(res.body).to.have.property("result");
            expect(res.body.result).to.be.an("array");

            // Verify structure for chart
            if (res.body.result.length > 0) {
                expect(res.body.result[0]).to.have.property(`${DATASET_ID}_year`);
                expect(res.body.result[0]).to.have.property("yearAvg");
                expect(res.body.result[0].yearAvg).to.be.a("number");
            }
        });

        it("Should fail (400) for an invalid query (missing columns)", async function () {
            const invalidQuery = {
                WHERE: {},
                OPTIONS: { /* Missing COLUMNS */ }
            };

            const res = await request(SERVER_URL)
                .post("/V2/query")
                .send(invalidQuery);

            expect(res.status).to.be.equal(400);
            expect(res.body).to.have.property("error");
        });
    });

    // ========================================================================
    // User Story: Delete Dataset
    // ========================================================================
    describe("Story: Delete Dataset (DELETE /dataset/:id)", function () {

        it("Should delete an existing dataset and return its ID", async function () {
            // Setup: Add a dataset to delete
            await request(SERVER_URL)
                .post(`/V2/dataset/deleteMe/sections`)
                .send(zipContent)
                .set("Content-Type", "application/x-zip-compressed");

            const res = await request(SERVER_URL)
                .delete("/V2/dataset/deleteMe");

            expect(res.status).to.be.equal(200);
            expect(res.body).to.have.property("result", "deleteMe");
        });

        it("Should return 404 when deleting a non-existent dataset", async function () {
            const res = await request(SERVER_URL)
                .delete("/V2/dataset/nonExistentDataset");

            expect(res.status).to.be.equal(404);
            expect(res.body).to.have.property("error");
        });

        it("Should allow adding a dataset with the same ID after deletion", async function () {
            const id = "recycleId";

            // 1. Add
            await request(SERVER_URL).post(`/V2/dataset/${id}/sections`).send(zipContent).set("Content-Type", "application/x-zip-compressed");

            // 2. Delete
            await request(SERVER_URL).delete(`/V2/dataset/${id}`);

            // 3. Add again
            const res = await request(SERVER_URL)
                .post(`/V2/dataset/${id}/sections`)
                .send(zipContent)
                .set("Content-Type", "application/x-zip-compressed");

            expect(res.status).to.be.equal(200);
            expect(res.body.result).to.include(id);
        });
    });

});

// AI Tools were used in the creation of these tests


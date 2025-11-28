import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";
import Server from "../src/rest/Server";
import request, {Response} from "supertest";
import { describe, it, before, after } from "mocha";
import * as fs from "fs";
import * as path from "path";
import { clearDisk, getContentFromArchives, loadTestQuery } from "./TestUtil";
import {
    InsightDatasetKind,
    InsightError,
    IInsightFacade,
    NotFoundError,
    ResultTooLargeError,
    InsightResult,
    
} from "../src/controller/IInsightFacade";
import InsightFacade from "../src/controller/InsightFacade";
import { Application } from "express";
use(chaiAsPromised);

describe("ServerRoutes", function() {
    const VERSION: string = "V2";
    const port: number = 4321;
    let server: Server;
    let agent: any;

    beforeEach(async function () {
        // Create server instance
        server = new Server(port);

        // Start HTTP server
        await clearDisk();
        await server.start();
    });

    afterEach(async function () {
        await server.stop();
        await clearDisk();
    })

    //test put call
    it("POST /dataset/:id/:kind should return 200 on success inserting sections dataset", async function () {
        // load some dummy zip file buffer
       const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const id: number = 67;

        const res: Response = await request(`http://localhost:${port}`)
                .post(`/${VERSION}/dataset/${id}/sections`)
                .set("Content-Type", "application/x-zip-compressed")
                .send(zipBinary);
        

        expect(res.status).to.equal(200);
        expect(res.body).to.have.property("result");
        expect(res.body.result).to.deep.equal([`${id}`]); // from our stub
    });

    it("POST /dataset/:id/:kind should return 200 on success inserting rooms dataset", async function () {
        // load some dummy zip file buffer
        const zipBuffer = fs.readFileSync("test/resources/archives/campus.zip");

        const res: Response = await request(`http://localhost:${port}`)
                .post(`/${VERSION}/dataset/67/rooms`)
                .set("Content-Type", "application/x-zip-compressed")
                .send(zipBuffer);

        expect(res.status).to.equal(200);
        expect(res.body).to.have.property("result");
        expect(res.body.result).to.deep.equal(["67"]); // from our stub
    });

    it("POST /dataset/:id/:kind faultyid", async function () {
        // load some dummy zip file buffer
        const zipBuffer = fs.readFileSync("test/resources/archives/pair.zip");

        const res = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/courses_1212/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBuffer)
        expect(res.status).to.equal(400)
    });
    it("POST /dataset/:id/:kind invalid dataset kind", async function () {
        // load some dummy zip file buffer
        const zipBuffer = fs.readFileSync("test/resources/archives/pair.zip");

        const res = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/courseTest/notaDatasetKind`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBuffer)
        expect(res.status).to.equal(400)
    });
    it("POST /dataset/:id/:kind content invalid", async function () {
        // load some dummy zip file buffer
        const zipBuffer = fs.readFileSync("test/resources/archives/noCourseFolder.zip");
        const res = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/courseTest/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBuffer)
        expect(res.status).to.equal(400)
    });
    it("POST /dataset/:id/:kind duplicate id", async function () {
        // load some dummy zip file buffer
       const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const id: number = 67;

        const res: Response = await request(`http://localhost:${port}`)
                .post(`/${VERSION}/dataset/${id}/sections`)
                .set("Content-Type", "application/x-zip-compressed")
                .send(zipBinary);
        expect(res.status).to.equal(200);
        const res2 = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/${id}/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary)
        expect(res2.status).to.equal(400)
    });

    //test Delete call
    it("DELETE /dataset/:id success", async function () {
        const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const resPut =  await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/courseTest/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary)
        expect(resPut.status).to.equal(200)
        const resDel = await request(`http://localhost:${port}`)
            .delete(`/${VERSION}/dataset/courseTest`)
        expect(resDel.status).to.equal(200)
    })

    it("DELETE /dataset/:id invalidId", async function () {
        const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const resPut =  await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/courseTest/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary)
        expect(resPut.status).to.equal(200)
        const resDel = await request(`http://localhost:${port}`)
            .delete(`/${VERSION}/dataset/course_Test`)
        expect(resDel.status).to.equal(400)
    })

    it("DELETE /dataset/:id fail when course id doesn't exist", async function () {
        const resDel = await request(`http://localhost:${port}`)
            .delete(`/${VERSION}/dataset/courseTest`)
        expect(resDel.status).to.equal(404)
    })
    

    //test post query
    it("POST /query success", async function() {
        const query = {"WHERE": {
			"IS": {
				"sections_dept": "cpsc"
			}
		},
		"OPTIONS": {
			"COLUMNS": [
				"sections_dept",
				"sections_avg"
			],
			"ORDER": "sections_avg"
		}}
        const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const resAdd = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/sections/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary)
        expect(resAdd.status).to.equal(200);
        const res = await request(`http://localhost:${port}`)
                .post(`/${VERSION}/query`)
                .set("Content-Type", "application/json")
                .send(query);
        expect(res.status).to.equal(200);
    })

    it("POST /query invalidQuery column empty", async function() {
        const query = {"WHERE": {},
		"OPTIONS": {
			"COLUMNS": [			]
		}}
        const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const resAdd = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/sections/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary)
        expect(resAdd.status).to.equal(200);
        const res = await request(`http://localhost:${port}`)
                .post(`/${VERSION}/query`)
                .set("Content-Type", "application/json")
                .send(query);
        expect(res.status).to.equal(400);
    })
    it("POST /query invalidQuery output>5000", async function() {
        const query = {"WHERE": {
			"GT": {
				"sections_avg": 0
			}
		},
		"OPTIONS": {
			"COLUMNS": [
				"sections_dept",
				"sections_avg"
			],
			"ORDER": "sections_avg"
		}}
        const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const resAdd = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/sections/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary)
        expect(resAdd.status).to.equal(200);
        const res = await request(`http://localhost:${port}`)
                .post(`/${VERSION}/query`)
                .set("Content-Type", "application/json")
                .send(query);
        expect(res.status).to.equal(400);
    })
    it("POST /query invalidQuery column empty", async function() {
        const query = {"WHERE": {},
		"OPTIONS": {
			"COLUMNS": [			]
		}}
        const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const resAdd = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/sections/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary)
        expect(resAdd.status).to.equal(200);
        const res = await request(`http://localhost:${port}`)
                .post(`/${VERSION}/query`)
                .set("Content-Type", "application/json")
                .send(query);
        expect(res.status).to.equal(400);
    })

    //test get listDataSet
    it("GET /dataset one datasetloaded", async function() {
        const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const resAdd = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/sections/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary)
        expect(resAdd.status).to.equal(200)
        const res =await request(`http://localhost:${port}`)
            .get(`/${VERSION}/datasets`)
        expect(res.status).to.equal(200)
        expect(res.body.result.length).to.equal(1)
    })
    it("GET /dataset no datasetloaded", async function() {
        const res =await request(`http://localhost:${port}`)
            .get(`/${VERSION}/datasets`)
        expect(res.status).to.equal(200)
        expect(res.body.result.length).to.equal(0)
    })
    it("GET /dataset one section and one room datasetloaded", async function() {
        const zipBinary = fs.readFileSync("test/resources/archives/pair.zip");
        const resAdd = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/sections/sections`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary)
        const zipBinary2 = fs.readFileSync("test/resources/archives/campus.zip");
        const resAdd2 = await request(`http://localhost:${port}`)
            .post(`/${VERSION}/dataset/rooms/rooms`)
            .set("Content-Type", "application/x-zip-compressed")
            .send(zipBinary2)
        expect(resAdd2.status).to.equal(200)
        const res =await request(`http://localhost:${port}`)
            .get(`/${VERSION}/datasets`)
        expect(res.status).to.equal(200)
        expect(res.body.result.length).to.equal(2)
    })
})


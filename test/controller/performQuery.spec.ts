import { mock } from "node:test";
import {
	IInsightFacade,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
	ResultTooLargeError,
} from "../../src/controller/IInsightFacade";
import InsightFacade from "../../src/controller/InsightFacade";
import { clearDisk, getContentFromArchives, loadTestQuery } from "../TestUtil";

import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";

use(chaiAsPromised);

export interface ITestQuery {
	title?: string;
	input: unknown;
	errorExpected: boolean;
	expected: any;
}

describe("InsightFacade", function () {
	let facade: IInsightFacade;

	// Declare datasets used in tests. You should add more datasets like this!
	let sections: string;
	let notJson: string;
	let oneValid: string;
	let notValidText: string;
	let veryEmpty: string;
	let noCourseFolder: string;
	let typeMismatch: string;

	describe("performQuery", function () {
		let mckDataset: object[];

		beforeEach(() => {
			mckDataset = [
				{
					mock_dept: "CPSC",
					mock_id: "210",
					mock_title: "Software Engineering",
					mock_instructor: "Gregor Kiczales",
					mock_uuid: "5r",
					mock_avg: 76,
					mock_pass: 100,
					mock_fail: 10,
					mock_audit: 0,
					mock_year: 2017,
				},
				{
					mock_dept: "COMM",
					mock_id: "101",
					mock_title: "Business",
					mock_instructor: "John Doe",
					mock_uuid: "6t",
					mock_avg: 85,
					mock_pass: 150,
					mock_fail: 5,
					mock_audit: 0,
					mock_year: 2018,
				},
				{
					mock_dept: "BIOL",
					mock_id: "200",
					mock_title: "Biology",
					mock_instructor: "Jane Smith",
					mock_uuid: "7y",
					mock_avg: 90,
					mock_pass: 120,
					mock_fail: 2,
					mock_audit: 1,
					mock_year: 2019,
				},
				{
					mock_dept: "CPSC",
					mock_id: "110",
					mock_title: "Intro to Computer Science",
					mock_instructor: "Alice Johnson",
					mock_uuid: "8u",
					mock_avg: 70,
					mock_pass: 200,
					mock_fail: 20,
					mock_audit: 0,
					mock_year: 2017,
				},
			];
		});
	});
	it("should throw errors when dataset is not added", async function () {
		facade = new InsightFacade();
		const query = {
			WHERE: {
				GT: {
					mock_avg: 90,
				},
			},
			OPTIONS: {
				COLUMNS: ["mock_dept", "mock_avg"],
				ORDER: "mock_avg",
			},
		};
		await expect(facade.performQuery(query)).to.eventually.be.rejectedWith(NotFoundError);
	});
});

import { InsightDatasetKind, InsightError } from "../../src/controller/IInsightFacade";
import InsightFacade from "../../src/controller/InsightFacade";
import { clearDisk, getContentFromArchives } from "../TestUtil";

import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";
import { Section } from "../../src/controller/section";
import { SectionDataManager } from "../../src/controller/SectionDataManager";

use(chaiAsPromised);

export interface ITestQuery {
	title?: string;
	input: unknown;
	errorExpected: boolean;
	expected: any;
}

describe("InsightFacade Units", function () {
	let oneValid: string;

	let veryEmpty: string;

	before(async function () {
		// This block runs once and loads the datasets.

		oneValid = await getContentFromArchives("oneValid.zip");

		veryEmpty = await getContentFromArchives("veryempty.zip");

		//Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});

	beforeEach(async function () {});
	it("DataManager should reject if file contain result invalid structure(not an array)", async function () {
		try {
			const newManager = new SectionDataManager("course125", InsightDatasetKind.Sections, 0);
			await newManager.parsingIntoSection({ result: {} });
			expect.fail("should have thrown!");
		} catch (err) {
			expect(err).to.be.instanceof(InsightError);
		}
	});
	it("DataManager should reject if course folder doesn't exist)", async function () {
		try {
			const newManager = new SectionDataManager("course125", InsightDatasetKind.Sections, 0);
			await newManager.loadFolder(veryEmpty);
			expect.fail("should have thrown!");
		} catch (err) {
			expect(err);
		}
	});
	it("DataManager should pass if course folder does exist)", async function () {
		const newManager = new SectionDataManager("course125", InsightDatasetKind.Sections, 0);
		const result = await newManager.loadFolder(oneValid);
		expect(typeof result === "object");
	});

	describe("Unit tests for helpers", function () {
		it("should throw error related to invalid wildcard end", async function () {
			try {
				InsightFacade.matchesWildcard("hello", "h*ll*");
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should throw error with invalid dataset id", async function () {
			try {
				InsightFacade.extractDatasetId("h_");
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should throw error with invalid dataset id extra space", async function () {
			try {
				InsightFacade.extractDatasetId("h_ ");
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should throw error related to invalid wildcard start and end", async function () {
			try {
				InsightFacade.matchesWildcard("hello", "*e*l*");
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject invalid Scomparison", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				InsightFacade.evaluateSComparison(newSection, {
					mkey: "courses_avg",
					mcomp: "GT",
					mval: 90,
				});
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject SComp with not Object", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				InsightFacade.evaluateSComparison(newSection, "hi");
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject MComp with invalid comparator", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				InsightFacade.evaluateMComparison(newSection, "bleh", { sections_avg: 97 });
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject MComp with multiple keys", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				InsightFacade.evaluateMComparison(newSection, "bleh", { sections_avg: 97, sections_pass: 90 });
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject MComp with not object compare", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				InsightFacade.evaluateMComparison(newSection, "bleh", "hi");
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject extract section invalid key", async function () {
			try {
				InsightFacade.extractDatasetId("hello_ ");
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should return true on not object filter", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				expect(InsightFacade.evaluateFilter(newSection, "bleh")).to.be.equal(true);
			} catch (err) {
				expect.fail("should not have thrown");
				console.log(err);
			}
		});
		it("should not pass empty WHERE parse", async function () {
			try {
				InsightFacade.parseQuery({ WHERE: "hi", OPTIONS: {} });
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should not pass invalid dataset load", async function () {
			try {
				InsightFacade.loadDataset("hidasdjasidoasjdasodjasid");
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should not pass empty OPTIONS parse", async function () {
			try {
				InsightFacade.parseQuery({ WHERE: {}, OPTIONS: "hi" });
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should return dept", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "dept");
				expect(result).to.be.equal("CPSC");
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should return dept", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "id");
				expect(result).to.be.equal("110");
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should return avg", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "avg");
				expect(result).to.be.equal(85);
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should return instructor", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "instructor");
				expect(result).to.be.equal("Reid Holmes");
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should return title", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "title");
				expect(result).to.be.equal("Intro to Software Engineering");
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should return pass", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "pass");
				expect(result).to.be.equal(100);
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should return fail", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "fail");
				expect(result).to.be.equal(10);
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should return audit", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "audit");
				expect(result).to.be.equal(5);
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should return year", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "year");
				expect(result).to.be.equal(2021);
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should return uuid", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "uuid");
				expect(result).to.be.equal("12345");
			} catch (err) {
				expect.fail("should not have thrown");
				return err;
			}
		});
		it("should fail invalid id", async function () {
			try {
				const newSection: Section = {
					dept: "CPSC",
					id: "110",
					avg: 85,
					instructor: "Reid Holmes",
					title: "Intro to Software Engineering",
					pass: 100,
					fail: 10,
					audit: 5,
					uuid: "12345",
					year: 2021,
				};
				const result = InsightFacade.getSectionFieldValue(newSection, "bleh");
				expect.fail("should have thrown");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
	});
});

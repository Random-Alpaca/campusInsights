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
	let rooms: string;
	before(async function () {
		// This block runs once and loads the datasets.
		sections = await getContentFromArchives("pair.zip");
		notJson = await getContentFromArchives("notJson.zip");
		oneValid = await getContentFromArchives("oneValid.zip");
		notValidText = await getContentFromArchives("notValidText.zip");
		veryEmpty = await getContentFromArchives("veryempty.zip");
		noCourseFolder = await getContentFromArchives("noCourseFolder.zip");
		rooms = await getContentFromArchives("campus.zip");

		//Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});

	beforeEach(async function () {
		facade = new InsightFacade();
	});

	describe("AddDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});

		it("should reject with an empty dataset id", async function () {
			try {
				await facade.addDataset("", sections, InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});

		it("should reject with an underscore only dataset id", async function () {
			try {
				await facade.addDataset("_", sections, InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject with an underscore dataset id", async function () {
			try {
				await facade.addDataset("CPSC_110", sections, InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject with a whitespace dataset id", async function () {
			try {
				await facade.addDataset(" ", sections, InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should successfully add a valid dataset", async function () {
			const result = await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
			expect(result).to.have.members(["course125"]);
		});
		it("should reject adding the same dataset twice", async function () {
			try {
				await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
				await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
				// //console.log(result);
				// //console.log(result2);
				expect.fail("should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should succesfully add two different datasets", async function () {
			await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
			const result = await facade.addDataset("classes", sections, InsightDatasetKind.Sections);
			expect(result).to.have.members(["course125", "classes"]);
		});

		it("should reject adding to an invalid dataset", async function () {
			try {
				await facade.addDataset("course125", notValidText, InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
				// //console.log(err);
			}
		});
		it("should reject adding to not a dataset", async function () {
			try {
				await facade.addDataset("course125", notJson, InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
				////console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
				////console.log(err);
			}
		});
		it("should reject adding to an empty dataset", async function () {
			try {
				await facade.addDataset("course125", "", InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
				////console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
				//console.log(err);
			}
		});
		it("should reject adding to a dataset with at least one valid section", async function () {
			try {
				await facade.addDataset("emptySections", oneValid, InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
				//console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject adding to a dataset with no files", async function () {
			try {
				await facade.addDataset("course125", veryEmpty, InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
				//console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
				//console.log(err);
			}
		});
		it("should reject adding to a dataset with no courses folder", async function () {
			try {
				await facade.addDataset("course125", noCourseFolder, InsightDatasetKind.Sections);
				expect.fail("should have thrown!");
				//console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
				//console.log(err);
			}
		});

		it("should add a course once it's been removed", async function () {
			try {
				await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("course125");
				const result = await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
				expect(result).to.have.members(["course125"]);
			} catch (err) {
				expect.fail("", err);
				//console.log(err);
			}
		});
		it("should do persistence", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				// later...
				const newInstance = new InsightFacade();
				// this should still work, and work the same as facade.removeDataset("ubc")
				const result = await newInstance.removeDataset("ubc");
				expect(result).to.equal("ubc");
			} catch (err) {
				expect.fail("", err);
				//console.log(err);
			}
		});
	});

	describe("ListDatasets", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});
		it("should return an empty array due to empty", async function () {
			try {
				const result = await facade.listDatasets();
				expect(result).to.be.empty;
			} catch (err) {
				expect.fail("should not have thrown!", err);
				//console.log(err);
			}
		});
		it("should return a thing due to has thing", async function () {
<<<<<<< HEAD
			await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
			const result = await facade.listDatasets();
			expect(result).has.length(1);
		});
		it("should return one things in each sections and rooms folder", async function () {
			await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
			await facade.addDataset("room123", rooms, InsightDatasetKind.Rooms);
			const result = await facade.listDatasets();
			expect(result).has.length(2);
		});
		it("should return one room", async function () {
			await facade.addDataset("room123", rooms, InsightDatasetKind.Rooms);
			const result = await facade.listDatasets();
			expect(result).has.length(1);
		});
		it("should throw an error when removing a non-existent dataset", async function () {
			try {
				await facade.addDataset("section1", rooms, InsightDatasetKind.Rooms);
				await facade.removeDataset("room123");
				const listResult = await facade.listDatasets();
				expect(listResult).to.be.empty;
			} catch (err) {
				expect(err).to.be.instanceof(NotFoundError);
=======
			try {
				await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
				const result = await facade.listDatasets();
				expect(result).has.length(1);
			} catch (err) {
				expect.fail("should not have thrown!", err);
				//console.log(err);
>>>>>>> 78353963c3d112d76ddbad5639a0c9acf24f43b6
			}
		});
	});

	describe("RemoveDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});
		it("should reject removal with an empty dataset id", async function () {
			try {
				await facade.removeDataset("");
				expect.fail("should have thrown!");
				//console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject removal with an underscore_only dataset id", async function () {
			try {
				await facade.removeDataset("_");
				expect.fail("should have thrown!");
				//console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject removal with an underscore dataset id", async function () {
			try {
				await facade.removeDataset("CPSC_110");
				expect.fail("should have thrown!");
				//console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject removal with a whitespace dataset id", async function () {
			try {
				await facade.removeDataset(" ");
				expect.fail("should have thrown!");
				//console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(InsightError);
			}
		});
		it("should reject removing a non-existent dataset", async function () {
			try {
				await facade.removeDataset("SFUCourse50000");
				expect.fail("should have thrown!");
				//console.log(result);
			} catch (err) {
				expect(err).to.be.instanceof(NotFoundError);
			}
		});
		it("should successfully remove an existing dataset", async function () {
			try {
				await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
				const result = await facade.removeDataset("course125");
				expect(result).to.equal("course125");
			} catch (err) {
				expect.fail("should not have thrown!", err);
				//console.log(err);
			}
		});
		it("should reject removing a dataset that was already removed", async function () {
			try {
				await facade.addDataset("course125", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("course125");
				await facade.removeDataset("course125");
				expect.fail("should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceof(NotFoundError);
				//console.log(err);
			}
		});
	});

	describe("PerformQuery", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behaviour of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */
		async function checkQuery(this: Mocha.Context): Promise<void> {
			if (!this.test) {
				throw new Error(
					"Invalid call to checkQuery." +
						"Usage: 'checkQuery' must be passed as the second parameter of Mocha's it(..) function." +
						"Do not invoke the function directly."
				);
			}
			// Destructuring assignment to reduce property accesses
			const { input, expected, errorExpected } = await loadTestQuery(this.test.title);
			let result: InsightResult[] = []; // dummy value before being reassigned
			try {
				result = await facade.performQuery(input);
				////console.log(result);
			} catch (err) {
				if (!errorExpected) {
					expect.fail(`performQuery threw unexpected error: ${err}`);
				}
				if (expected === "ResultTooLargeError") {
					expect(err).to.be.instanceof(ResultTooLargeError);
				} else {
					expect(err).to.be.instanceof(InsightError);
				}
				return;
			}
			if (errorExpected) {
				expect.fail(`performQuery resolved when it should have rejected with ${expected}`);
			}
			expect(result.length).to.equal(expected.length);
			// expect(result).to.have.deep.members(expected);
		}

		before(async function () {
			facade = new InsightFacade();
			sections = await getContentFromArchives("pair.zip");
			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
			const loadDatasetPromises: Promise<string[]>[] = [
				facade.addDataset("sections", sections, InsightDatasetKind.Sections),
			];

			try {
				await Promise.all(loadDatasetPromises);
			} catch (err) {
				throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			}
		});

		after(async function () {
			await clearDisk();
		});

		// Examples demonstrating how to test performQuery using the JSON Test Queries.
		// The relative path to the query file must be given in square brackets.
		it("[invalid/andDoesNotHaveArray.json] andDoesNotHaveArray", checkQuery);
		it("[invalid/capUuidAll.json] cap uuid all", checkQuery);
		it("[invalid/capUuidFirst.json] cap uuid first", checkQuery);
		it("[invalid/columnsEmpty.json] columns empty", checkQuery);
		it("[invalid/invalid.json] Query missing WHERE", checkQuery);
		it("[invalid/invalidCap.json] invalid cap", checkQuery);
		it("[invalid/invalidCapField.json] invalid cap field", checkQuery);
		it("[invalid/invalidDoubledWildS.json] invalidDoubledWildS", checkQuery);
		it("[invalid/invalidFilter.json] invalidFilter", checkQuery);
		it("[invalid/invalidKey.json] invalid key", checkQuery);
		it("[invalid/invalidKeySections.json] invalidKeySections", checkQuery);
		it("[invalid/invalidKeySectionsDouble.json] invalidKeySectionsDouble", checkQuery);
		it("[invalid/invalidKeyTypeM.json] invalidKeyTypeM", checkQuery);
		it("[invalid/invalidKeyTypeS.json] invalidKeyTypeS", checkQuery);
		it("[invalid/invalidLowerCaseFilter.json] invalidLowerCaseFilter", checkQuery);
		it("[invalid/invalidMKey.json] invalidMKey", checkQuery);
		it("[invalid/invalidNotMispelled.json] invalidNotMispelled", checkQuery);
		it("[invalid/invalidValueTypeM.json] invalidValueTypeM", checkQuery);
		it("[invalid/invalidValueTypeS.json] invalidValueTypeS", checkQuery);
		it("[invalid/malformed1.json] invalidValueTypeS", checkQuery);
		it("[invalid/messInOptions.json] messinOptions", checkQuery);
		it("[invalid/missingwhere.json] missingwhere", checkQuery);
		it("[invalid/multiDatasets.json] multi datasets", checkQuery);
		it("[invalid/noOptions.json] no options", checkQuery);
		it("[invalid/optionsEmpty.json] optionsEmpty", checkQuery);
		it("[invalid/optionsInvalid.json] optionsInvalid", checkQuery);
		it("[invalid/optionsInvalidKey.json] optionsInvalidKey", checkQuery);
		it("[invalid/optionsNoColumns.json] optionsNoColumns", checkQuery);
		it("[invalid/reallymessedupinput.json] reallymessedupinput", checkQuery);
		it("[invalid/squaredbrackets.json] squaredbrackets", checkQuery);
		it("[invalid/squaredWhereInvalid.json] squared where invalid", checkQuery);
		it("[invalid/toobigempty.json] toobigempty", checkQuery);
		it("[invalid/tOOLARGE.json] TOO LARGE", checkQuery);
		it("[invalid/whereIsNotObject.json] whereIsNotObject", checkQuery);
		it("[invalid/wildcardInvalidMid.json] wildcardInvalidMid", checkQuery);
		it("[invalid/wrongSet.json] wrong set", checkQuery);
		it("[invalid/numberOrder.json] number options", checkQuery);
		it("[invalid/numberOptions.json] number order", checkQuery);
		it("[invalid/emptyOrder.json] empty options", checkQuery);
		it("[invalid/emptyColumns.json] empty columns", checkQuery);
		it("[invalid/invalidApply.json] invalidApply", checkQuery);

		it("[valid/allCpsc.json] all cpsc", checkQuery);
		it("[valid/allSectionId.json] all section id", checkQuery);
		it("[valid/allTitle.json] all title", checkQuery);
		it("[valid/allUuid.json] all uuid", checkQuery);
		it("[valid/allWang.json] all wang", checkQuery);
		it("[valid/andGtSectionsLtPass.json] and gt sections lt pass", checkQuery);
		// it("[valid/andGtYearLtAudit.json] and gt year lt audit", checkQuery);
		it("[valid/andTwoOrs.json] and two ors", checkQuery);
		it("[valid/andTwoOrsNotPass.json] and two ors not pass", checkQuery);
		it("[valid/auditOrder.json] audit order", checkQuery);
		it("[valid/cOMPLEX.json] COMPLEX", checkQuery);
		it("[valid/deptOrder.json] dept order", checkQuery);
		it("[valid/doubleNot.json] doubleNot", checkQuery);
		it("[valid/empty.json] empty", checkQuery);
		it("[valid/emptyWithNumericalString.json] emptyWithNumericalString", checkQuery);
		it("[valid/exactMatch85.json] exact match 85", checkQuery);
		it("[valid/failOrder.json] fail order", checkQuery);
		it("[valid/greatEqual85WildcardStart.json] Great Equal 85 Wildcard Start", checkQuery);
		it("[valid/greaterStrict97.json] greater strict 97", checkQuery);
		it("[valid/highAudit.json] high audit", checkQuery);
		it("[valid/highFail.json] high fail", checkQuery);
		it("[valid/highPass.json] high pass", checkQuery);
		it("[valid/highYear.json] high year", checkQuery);
		it("[valid/idOrder.json] id order", checkQuery);
		it("[valid/instructorOrder.json] instructor order", checkQuery);
		it("[valid/lessSeven.json] less seven", checkQuery);
		it("[valid/noOrder.json] noOrder", checkQuery);
		it("[valid/orGtAvgGtPass.json] or gt avg gt pass", checkQuery);
		it("[valid/orGtFailGtAudit.json] or gt fail gt audit", checkQuery);
		it("[valid/orGtFailGtPass.json] or gt fail gt pass", checkQuery);
		it("[valid/orGtYearGtAudit.json] or gt year gt audit", checkQuery);
		it("[valid/orIsCpscGtPass.json] or is cpsc gt pass", checkQuery);
		it("[valid/orIsIdGtPass.json] or is id gt pass", checkQuery);
		it("[valid/orIsInstructorGtPass.json] or is instructor gt pass", checkQuery);
		it("[valid/orIsTitleGtPass.json] or is title gt pass", checkQuery);
		it("[valid/orIsUuidGtPass.json] or is uuid gt pass", checkQuery);
		it("[valid/passOrder.json] pass order", checkQuery);
		it("[valid/simple.json] SELECT dept, avg WHERE avg > 97", checkQuery);
		it("[valid/titleOrder.json] title order", checkQuery);
		it("[valid/uuidOrder.json] uuid order", checkQuery);
		it("[valid/validCrossFilterTypes.json] validCrossFilterTypes", checkQuery);
		it("[valid/validMiddle.json] validMiddle", checkQuery);
		it("[valid/validNotTest.json] validNotTest", checkQuery);
		it("[valid/validOuter.json] validOuter", checkQuery);
		it("[valid/validWildFandE.json] validWildFandE", checkQuery);
		it("[valid/wildcard.json] wildcardBackValid", checkQuery);
		it("[valid/wildcardBackOnly.json] wildcard back only", checkQuery);
		it("[valid/wildcardFrontOnly.json] wildcard front only", checkQuery);
		it("[valid/yearOrder.json] year order", checkQuery);
		it("[valid/testRoomsTransformations.json] testRoomsTransformation", checkQuery);
		it("[valid/getCount.json] getCount", checkQuery);
		it("[valid/getMax.json] getMax", checkQuery);
		it("[valid/getMin.json] getMin", checkQuery);
		it("[valid/getSum.json] getSum", checkQuery);
	});

	describe("PerformQueryRoom", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behaviour of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */
		async function checkQuery(this: Mocha.Context): Promise<void> {
			if (!this.test) {
				throw new Error(
					"Invalid call to checkQuery." +
						"Usage: 'checkQuery' must be passed as the second parameter of Mocha's it(..) function." +
						"Do not invoke the function directly."
				);
			}
			// Destructuring assignment to reduce property accesses
			const { input, expected, errorExpected } = await loadTestQuery(this.test.title);
			let result: InsightResult[] = []; // dummy value before being reassigned
			try {
				result = await facade.performQuery(input);
				////console.log(result);
			} catch (err) {
				if (!errorExpected) {
					expect.fail(`performQuery threw unexpected error: ${err}`);
				}
				if (expected === "ResultTooLargeError") {
					expect(err).to.be.instanceof(ResultTooLargeError);
				} else {
					expect(err).to.be.instanceof(InsightError);
				}
				return;
			}
			if (errorExpected) {
				expect.fail(`performQuery resolved when it should have rejected with ${expected}`);
			}
			expect(result.length).to.equal(expected.length);
			// expect(result).to.have.deep.members(expected);
		}

		before(async function () {
			facade = new InsightFacade();
<<<<<<< HEAD
			rooms = await getContentFromArchives("campus.zip");
			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
=======
			const rooms: string = await getContentFromArchives("campus.zip");
>>>>>>> 78353963c3d112d76ddbad5639a0c9acf24f43b6
			const loadDatasetPromises: Promise<string[]>[] = [facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms)];

			try {
				await Promise.all(loadDatasetPromises);
			} catch (err) {
				throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			}
		});

		after(async function () {
			await clearDisk();
		});

		// Examples demonstrating how to test performQuery using the JSON Test Queries.
		// The relative path to the query file must be given in square brackets.

		it("[valid/dMPMore20.json] DMP More 20", checkQuery);
		it("[valid/validAllRooms.json] valid all rooms", checkQuery);
		it("[valid/downSortTransform.json] Down Sort Transform", checkQuery);
		it("[invalid/invalidEmptyOrder.json] invalid empty order", checkQuery);
		it("[invalid/invalidSideOrder.json] invalid side order", checkQuery);
		it("[invalid/invalidTransformationArray.json] invalid transformation array", checkQuery);
		it("[invalid/invalidTransformationObjects.json] invalid transformation objects", checkQuery);
	});
});

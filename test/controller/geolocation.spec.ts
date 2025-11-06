import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";

import { GeoResponse, fetchGeoLocation } from "../../src/controller/geolocation";

use(chaiAsPromised);
const Hugh_Dempster = "6245 Agronomy Road V6T 1Z4";
describe("Geolocation Controller", function () {
	it("should fetch geolocation for a valid address", async function () {
		const address = Hugh_Dempster;
		const result = await fetchGeoLocation(address);
		expect(result).to.have.property("lat").that.is.a("number");
		expect(result).to.have.property("lon").that.is.a("number");
	});

	it("should return an error for an invalid address", async function () {
		const address = "This is not a real address 12345";
		const result: GeoResponse = await fetchGeoLocation(address);
		expect(result).to.have.property("error").that.is.a("string");
	});
});

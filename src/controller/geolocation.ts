export interface GeoResponse {
	lat?: number;
	lon?: number;
	error?: string;
}
export async function fetchGeoLocation(address: string): Promise<GeoResponse> {
	const teamNumber = "084";
	const encodedAddress = encodeURIComponent(address);
	// //console.log(encodedAddress);
	const url = `http://cs310.students.cs.ubc.ca:11316/api/v1/project_team${teamNumber}/${encodedAddress}`;
	//curl -i http://cs310.students.cs.ubc.ca:11316/api/v1/project_team084/6245%20Agronomy%20Road%20V6T%201Z4

	try {
		const response = await fetch(url);
		////console.log(response);
		if (!response.ok) {
			throw new Error(`HTTP error: ${response.status}`);
		}

		const data: GeoResponse = await response.json();
		return data;
	} catch (err: any) {
		// console.error(`Failed to fetch geolocation for ${address}:`, err);
		return { error: err.message };
	}
}

export interface GeoResponse {
	lat?: number;
	lon?: number;
	error?: string;
}

//requires address string, returns a promise that resolves to GeoResponse
export async function fetchGeoLocation(address: string): Promise<GeoResponse> {
	const teamNumber = "084";
	const encodedAddress = encodeURIComponent(address);

	const url = `http://cs310.students.cs.ubc.ca:11316/api/v1/project_team${teamNumber}/${encodedAddress}`;
	try {
		const response = await fetch(url);
		if (!response.ok) {
			throw new Error(`HTTP error: ${response.status}`);
		}

		const data: GeoResponse = (await response.json()) as GeoResponse;
		return data;
	} catch (err: any) {
		return { error: err.message };
	}
}

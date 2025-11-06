import { Section } from "./section";
import { Room } from "./Room";
export interface DataType {
	data: Section | Room;
}

export interface SectionDataType extends DataType {
	data: Section;
}

export interface RoomDataType extends DataType {
	data: Room;
}

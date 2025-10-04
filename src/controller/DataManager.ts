import JSZIP from "jszip";
import { InsightError } from "./IInsightFacade";
import { field } from "./queryType";
export class DataManager {
    private name: string;
    private data: course[];
    private zip = new JSZIP();

    // requires name as string for dataset ID
    // construct an empty DataManager
    constructor(name: string) {
        this.name = name;
        this.data =[];
    }

    // get the name of the dataset
    public getName(): string {
        return this.name;
    }

    // get all the courses in the dataset as course objects
    public getData(): course[] {
        return this.data;
    }

    // requires content as base64 string
    // returns a promise that resolves to an array of course objects
    // or rejects with an InsightError if the content is invalid
    public async addData(content: string): Promise<course[]> {
        try {
            // content is already base64
            await this.zip.loadAsync(content, { base64: true });

            // only iterate files inside course/
            const courseFiles = Object.keys(this.zip.files).filter(name => name.startsWith("course/"));

            for (const filename of courseFiles) {
                const file = this.zip.files[filename];
                if (file.dir) continue;

                try {
                    const text = await file.async("string");

                    // Try JSON parse
                    try {
                        const parsed = JSON.parse(text);
                        this.data.push(...this.addCourse(parsed));
                        console.log(" Parsed file:", filename, parsed);
                    } catch {
                        console.warn(" Skipped non-JSON file:", filename);
                    }
                } catch (err) {
                    console.error("Error reading file:", filename, err);
                }
            }

            
            return this.data;

        } catch (err) {
            console.error(" Failed to unzip base64 content:", err);
            // reject the promise
            throw err;
        }
    }

    // doesn't do anything for now
    public isValidCourse(entry: any): boolean {
        return true;
    }
    

    // requires parsed as any (the result of JSON.parse)
    // returns an array of course objects
    public addCourse(parsed: any): course[] {    

        if (!parsed.result || !Array.isArray(parsed.result)) {
            return []; // Return empty array if no valid courses
        }

        return parsed.result.map((entry: any) =>
        new course(
            entry.Avg,
            entry.Pass,
            entry.Fail,
            entry.Audit,
            Number(entry.Year),
            entry.Subject,
            String(entry.Course),
            entry.Title,
            entry.Professor,
            String(entry.id) // numeric → string
        )
    );
    }

    //doesn't do anything for now
    public setData(data: course[]): void {
        this.data = data;
    }

    // requires atribute as string and value as string 
    // returns an array of course objects that compare to the value, accounted for wildcards if necessary
    public findCourseSfield(atribute: string,option: string, value: string): course[] {
        if (typeof value !== "string") {
            throw new InsightError("Value must be a string for string fields");
        }
        return this.data.filter((course) => {
            const courseValue = (course as any)[atribute];
             if (option === "IS" && typeof courseValue === "string") {
                // Handle wildcard matching
                const regex = new RegExp("^" + value.replace(/\*/g, ".*") + "$");
                return regex.test(courseValue);
            }
            return false;
        });   
    }

    // requires atribute as string and value as number
    // returns an array of course objects that compare to the value based on the option (GT, LT, EQ)
    public findCourseNfield(atribute: string,option: string, value: number): course[] {
        if(typeof value !== "number") {
            throw new InsightError("Value must be a number for number fields");
        }
        return this.data.filter((course) => {
            const courseValue = (course as any)[atribute];
                if (option === "GT" && typeof courseValue === "number") {
                    return courseValue > value;
                } else if (option === "LT" && typeof courseValue === "number") {
                    return courseValue < value;
                } else if (option === "EQ" && typeof courseValue === "number") {
                    return courseValue === value;
                }
                return false;
        });   
    }
    
}
class course{
    private avg: number;
    private pass: number;
    private fail: number
    private audit: number;
    private year: number;
    private dept: string;
    private id: string;
    private title: string;
    private instructor: string;
    private uuid: string;
    constructor(avg: number, pass: number, fail: number, audit: number, year: number, dept: string, id: string, title: string, instructor: string, uuid: string) {
        this.avg = avg;
        this.pass = pass;
        this.fail = fail;
        this.audit = audit;
        this.year = year;
        this.dept = dept;
        this.id = id;
        this.title = title;
        this.instructor = instructor;
        this.uuid = uuid;
    }
    public getAvg(): number {
        return this.avg;
    }
    public getPass(): number {
        return this.pass;
    }
    public getFail(): number {
        return this.fail;
    }
    public getAudit(): number {
        return this.audit;
    }
    public getYear(): number {
        return this.year;
    }
    public getDept(): string {
        return this.dept;
    }
    public getId(): string {
        return this.id;
    }
    public getTitle(): string {
        return this.title;
    }
    public getInstructor(): string {
        return this.instructor;
    }
    public getUuid(): string {
        return this.uuid;
    }
}
import JSZIP from "jszip";
import { InsightError } from "./IInsightFacade";
class DataManager {
    private name: string;
    private data: course[];

    constructor(name: string) {
        this.name = name;
        this.data = [];
    }
    public getName(): string {
        return this.name;
    }
    public getData(): course[] {
        return this.data;
    }
    public addData(content: string): Promise<void> {
        const zip = new JSZIP();
        return zip.loadAsync(content, { base64: true }).then((unzipped) => {
            const filePromises: Promise<void>[] = [];
            unzipped.forEach((relativePath, file) => {
                if (!file.dir && relativePath.endsWith(".json")) {
                    const filePromise = file.async("string").then((fileContent) => {
                        try {
                            const jsonData = JSON.parse(fileContent);
                            if (Array.isArray(jsonData)) {
                                jsonData.forEach((entry) => {
                                    if (this.isValidCourse(entry)) {
                                        const courseEntry = new course(
                                            entry.Avg,
                                            entry.Pass,
                                            entry.Fail,
                                            entry.Audit,
                                            entry.Year,
                                            entry.Dept,
                                            entry.Id,
                                            entry.Title,
                                            entry.Instructor,
                                            entry.uuid
                                        );
                                        this.data.push(courseEntry);
                                    }
                                });
                            }
                        } catch (e) {
                            // Invalid JSON, skip this file
                            throw new InsightError("Invalid JSON file");
                        }             });
                    filePromises.push(filePromise);
                }
            });
            return Promise.all(filePromises).then(() => {});
        });
    }
    public isValidCourse(entry: any): boolean {

    }
    public isValidContent(content: string): Promise<boolean> {
    }


    public setData(data: course[]): void {
        this.data = data;
    }

    //course("Cpsc",0,0,null),gt ls,is, eq 
    public findCourse(c: course[],atribute: string, options: string, value: any): course[] {
        return course[];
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
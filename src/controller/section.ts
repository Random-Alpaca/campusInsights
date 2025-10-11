export class section {
    public dept: string;
    public id: string;
    public avg: number;
    public instructor: string;
    public title: string;
    public pass: number;
    public fail: number;
    public audit: number;
    public uuid: string;
    public year: number;
    
    constructor(department?: string, courseId?: string, average?: number, instructorName?: string, courseTitle?: string, passCount?: number, failCount?: number, auditCount?: number, uniqueId?: string, yearValue?: number) {
        this.dept = department || "";
        this.id = courseId || "";
        this.avg = average || 0;
        this.instructor = instructorName || "";
        this.title = courseTitle || "";
        this.pass = passCount || 0;
        this.fail = failCount || 0;
        this.audit = auditCount || 0;
        this.uuid = uniqueId || "";
        this.year = yearValue || 0;
    }

    public toJson(): any {
        return {
            dept: this.dept,
            id: this.id,
            avg: this.avg,
            instructor: this.instructor,
            title: this.title,
            pass: this.pass,
            fail: this.fail,
            audit: this.audit,
            uuid: this.uuid,
            year: this.year
        };
    }

}

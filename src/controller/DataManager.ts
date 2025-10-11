import { InsightDataset, InsightDatasetKind, InsightError } from "./IInsightFacade";
import { section } from "./section";
import JSZip from "jszip"; 
export class DataManager {
	public insightDataset: InsightDataset;
	public sections: section[];

	constructor(id: string, kind: InsightDatasetKind, numRow: number) {
		this.insightDataset = {
			id: id,
			kind: kind,
			numRows: numRow,
		};
		this.sections = [];
	}

	//require content as a base64 string of the zip file
	//zip file when decompress need to have a courses folder with all the section ex: cpsc310, math100,etc
	//return promise object that doesn't need to return as the sections will hold everything
  public async readZip(content: string): Promise<void> {
    try {
        const zip = new JSZip();
        const loadedZip = await zip.loadAsync(content, {base64: true});
        
        // Check if courses folder exists
        if (!loadedZip.folder("courses")) {
            throw new InsightError("No courses folder found in zip");
        }

        // Get all files in courses folder
        const coursesFolder = loadedZip.folder("courses");
        if (!coursesFolder) {
            throw new InsightError("No courses folder found in zip");
        }
        const courseFiles = coursesFolder.files;
        const sectionPromises: Promise<section[]>[] = [];

        // Iterate through files in courses folder
        for (const filename in courseFiles) {
            const file = loadedZip.file(filename);
            if (!file) {
                throw new InsightError(`Failed to read file: ${filename}`);
            }
            try {
                const fileContent = await file.async("string");
                const parsedContent = JSON.parse(fileContent);
                sectionPromises.push(this.parsingIntoSection(parsedContent));
            } catch (err) {
                throw new InsightError(`Failed to parse file ${filename}: ${err}`);
            }
        }

        // Wait for all parsing to complete
        const sectionArrays = await Promise.all(sectionPromises);
        
        // Flatten arrays and add to sections
        this.sections = sectionArrays.flat();
        this.insightDataset.numRows = this.sections.length;

        if (this.sections.length === 0) {
            throw new InsightError("No valid sections found in dataset");
        }
    } catch (error) {
        if (error instanceof InsightError) {
            throw error;
        }
        throw new InsightError("Failed to process zip file");
    }
}

	//require parsed data from file in course, parse the data into a section and push it to list
  private isValidSection(entry: any): boolean {
    // Check if required fields exist and have correct types
    if (typeof entry.Avg !== "number" ||
        typeof entry.Pass !== "number" ||
        typeof entry.Fail !== "number" ||
        typeof entry.Audit !== "number" ||
        typeof entry.Year !== "string" ||  // Note: Year comes as string
        typeof entry.Subject !== "string" ||
        typeof entry.Course !== "string" ||
        typeof entry.Professor !== "string" ||
        typeof entry.Title !== "string" ||
        typeof entry.id !== "number"      // Note: id is numeric in the input
    ) {
        return false;
    }
    return true;
}

public parsingIntoSection(parsed: any): Promise<section[]> {
  return new Promise<section[]>((resolve, reject) => {
      if (!parsed || !parsed.result || !Array.isArray(parsed.result)) {
          return reject(new InsightError("Invalid JSON structure"));
      }

      const sections: section[] = [];
      for (const entry of parsed.result) {
          if (this.isValidSection(entry)) {
              const newSection = new section();
              
              // Handle year parsing - allow empty but fail on invalid format
              if (entry.Year) {
                  const year = parseInt(entry.Year, 10);
                  if (isNaN(year)) {
                      return reject(new InsightError(`Invalid year format: ${entry.Year}`));
                  }
                  newSection.year = year;
              } else {
                  newSection.year = 1900; // Default value for empty year
              }

              // Set numeric fields
              newSection.avg = entry.Avg;
              newSection.pass = entry.Pass;
              newSection.fail = entry.Fail;
              newSection.audit = entry.Audit;
              
              // Set string fields
              newSection.dept = entry.Subject.toString();
              newSection.id = entry.Course.toString();
              newSection.instructor = entry.Professor;
              newSection.title = entry.Title;
              newSection.uuid = entry.id.toString();

              sections.push(newSection);
          }
      }

      if (sections.length === 0) {
          return reject(new InsightError("No valid sections found in file"));
      }

      resolve(sections);
  });
}
	public unparsingFromSection(): Promise<string[]> {
		throw new Error("Method not implemented.");
	}
}

type mfield = "avg" | "pass" | "fail" | "audit" | "year";
type sfield = "dept" | "id" | "title" | "instructor" | "uuid";

export type field = Record<mfield, number> & Record<sfield, string>;
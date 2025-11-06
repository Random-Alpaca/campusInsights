export interface Node {
	nodeName: string;
	tagName?: string;
	attrs?: { name: string; value: string }[];
	childNodes?: Node[];
	value?: string;
}

export function findAll(node: Node, tagName: string): Node[] {
	const results: Node[] = [];
	if (node.tagName === tagName) results.push(node);
	node.childNodes?.forEach((child) => results.push(...findAll(child, tagName)));
	return results;
}

export function getText(node: Node): string {
	if (node.nodeName === "#text") return node.value?.trim() ?? "";
	return (node.childNodes ?? []).map(getText).join(" ").trim();
}

export function extractRowTexts(tr: Node): string[] {
	const tds = findAll(tr, "td");
	const texts: string[] = [];

	for (const td of tds) {
		const text = getText(td);
		if (text && text !== "More info") {
			// ignore empty and 'More info'
			texts.push(text);
		}
	}

	return texts;
}

// Compares what the API answers with what public/openapi.json says.
import { expect } from "bun:test";
import { readFileSync } from "node:fs";

interface Schema {
	$ref?: string;
	type?: string | string[];
	enum?: unknown[];
	items?: Schema;
	properties?: Record<string, Schema>;
	required?: string[];
}

export const doc = JSON.parse(
	readFileSync(new URL("../public/openapi.json", import.meta.url), "utf8"),
);

/** Where a value differs from its description. */
export function differs(
	value: unknown,
	schema: Schema,
	where = "answer",
): string[] {
	const s: Schema = schema.$ref
		? doc.components.schemas[schema.$ref.split("/").pop() as string]
		: schema;
	if (s.enum) return s.enum.includes(value) ? [] : [`${where} is ${value}`];
	const type =
		value === null
			? "null"
			: Array.isArray(value)
				? "array"
				: Number.isInteger(value)
					? "integer"
					: typeof value;
	if (
		![s.type].flat().includes(type) &&
		!(type === "integer" && [s.type].flat().includes("number"))
	)
		return [`${where} is ${type}`];
	if (Array.isArray(value))
		return value.flatMap((v) => differs(v, s.items as Schema, `${where}[]`));
	if (type !== "object") return [];
	const fields = value as Record<string, unknown>;
	const missing = (s.required ?? [])
		.filter((k) => !(k in fields))
		.map((k) => `${where}.${k} is missing`);
	return [
		...missing,
		...Object.entries(fields).flatMap(([k, v]) =>
			s.properties?.[k]
				? differs(v, s.properties[k], `${where}.${k}`)
				: [`${where}.${k} is not described`],
		),
	];
}

/** Expects this status, and an answer that fits its description. */
export async function expectDescribed(
	response: Response,
	path: string,
	status: number,
	method = "get",
	// biome-ignore lint/suspicious/noExplicitAny: a test reads any field
): Promise<any> {
	const body = await response.json();
	expect([path, response.status, body]).toEqual([path, status, body]);
	const said = doc.paths[path][method].responses[status];
	expect([path, status, Boolean(said)]).toEqual([path, status, true]);
	expect(differs(body, said.content["application/json"].schema)).toEqual([]);
	if (response.headers.has("retry-after"))
		expect(Object.keys(said.headers ?? {})).toEqual(["Retry-After"]);
	return body;
}

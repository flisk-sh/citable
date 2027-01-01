// Flisk Traces group 2b5f72af7303d1ef: an error at worker.js:3167 had no message, so nothing said what failed.
import { expect, test } from "bun:test";
import { answerLogged } from "../src/worker";

test("a request that throws is logged with its message and answered with a 500", async () => {
	const logged: string[] = [];
	const res = await answerLogged(
		() => {
			throw new TypeError("no page");
		},
		(...a) => logged.push(a.map(String).join(" ")),
	);
	expect(res.status).toBe(500);
	expect(logged[0]).toContain("no page");
	expect(logged[0]).toContain("TypeError");
});

test("a request that answers is left alone", async () => {
	const res = await answerLogged(
		async () => new Response("ok"),
		() => {
			throw new Error("should not log");
		},
	);
	expect(res.status).toBe(200);
});

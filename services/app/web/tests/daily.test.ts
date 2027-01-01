import { expect, setSystemTime, spyOn, test } from "bun:test";
import { CHECKS_A_DAY, DailyChecks, dayWait } from "../src/daily";

function namespace() {
	const kept = new Map<string, unknown>();
	const storage = {
		get: async (key: string) => kept.get(key),
		put: async (key: string, value: unknown) => void kept.set(key, value),
	};
	const object = new DailyChecks({ storage });
	return { kept, idFromName: (name: string) => name, get: () => object };
}

test("everybody together gets so many checks a day, and the count starts again at 00:00 UTC", async () => {
	setSystemTime(new Date("2026-12-27T23:59:00Z"));
	const days = namespace();
	expect(await dayWait(days)).toBe(0);
	days.kept.set("today", { day: "2026-12-27", n: CHECKS_A_DAY });
	expect(await dayWait(days)).toBe(60);
	setSystemTime(new Date("2026-12-28T00:00:00Z"));
	expect(await dayWait(days)).toBe(0);
	expect(days.kept.get("today")).toEqual({ day: "2026-12-28", n: 1 });
	setSystemTime();
});

test("a counter that fails or hangs does not stop a check", async () => {
	const broken = {
		idFromName: (name: string) => name,
		get: () => ({ fetch: () => Promise.reject(new Error("down")) }),
	};
	const said = spyOn(console, "error").mockImplementation(() => {});
	expect(await dayWait(broken)).toBe(0);
	const slow = {
		idFromName: (name: string) => name,
		get: () => ({ fetch: () => new Promise<Response>(() => {}) }),
	};
	// Flisk Traces group 2b5f72af7303d1ef: a slow counter let the check go on, yet was logged as an error.
	const warned = spyOn(console, "warn").mockImplementation(() => {});
	expect(await dayWait(slow, 5)).toBe(0);
	expect(said).toHaveBeenCalledTimes(1);
	expect(warned).toHaveBeenCalledWith(
		"The daily counter did not answer in time.",
	);
	warned.mockRestore();
	said.mockRestore();
});

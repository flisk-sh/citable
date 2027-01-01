// How many new checks everybody together may start in a day, counted in one Durable Object: a date and a number, nothing about who
// or what. The hourly limits in guard.ts are for one address and live in one isolate; this one holds over all of them.

interface Kept {
	day: string;
	n: number;
}

interface State {
	storage: {
		get(key: string): Promise<unknown>;
		put(key: string, value: unknown): Promise<void>;
	};
}

export const CHECKS_A_DAY = 5000;

export class DailyChecks {
	constructor(private readonly state: State) {}

	/** Counts one check. Answers {"wait": 0}, or the seconds until 00:00 UTC when the day is used up. */
	async fetch(): Promise<Response> {
		const now = new Date();
		const day = now.toISOString().slice(0, 10);
		const kept = (await this.state.storage.get("today")) as Kept | undefined;
		const n = kept?.day === day ? kept.n : 0;
		if (n >= CHECKS_A_DAY)
			return Response.json({
				wait: Math.ceil(
					(Date.parse(`${day}T00:00:00Z`) + 86_400_000 - now.getTime()) / 1000,
				),
			});
		await this.state.storage.put("today", { day, n: n + 1 });
		if (n + 1 === CHECKS_A_DAY)
			console.error(
				`All ${CHECKS_A_DAY} new checks of ${day} are used up; more are refused until 00:00 UTC.`,
			);
		return Response.json({ wait: 0 });
	}
}

export interface DailyNamespace {
	idFromName(name: string): unknown;
	// biome-ignore lint/suspicious/noExplicitAny: the id type is the runtime's
	get(id: any): { fetch(url: string): Promise<Response> };
}

/** Seconds to wait, or 0. A counter that fails or is slow lets the check go on: the limits per address still hold. */
export async function dayWait(
	namespace: DailyNamespace,
	patienceMs = 1000,
): Promise<number> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	// A slow counter is no failure: the check goes on, so it is a warning. A counter that breaks stays an error.
	const late = new Error("The daily counter did not answer in time.");
	try {
		const response = await Promise.race([
			namespace.get(namespace.idFromName("checks")).fetch("https://daily/"),
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(late), patienceMs);
			}),
		]);
		const { wait } = (await response.json()) as { wait?: unknown };
		return typeof wait === "number" ? wait : 0;
	} catch (error) {
		if (error === late) console.warn(late.message);
		else console.error(error);
		return 0;
	} finally {
		clearTimeout(timer);
	}
}

/** The answer when the day is used up. */
export const dayRefusal = (wait: number) => ({
	error:
		"Everybody together has used up the new checks of today. They start again at 00:00 UTC.",
	status: 429 as const,
	retryAfter: wait,
});

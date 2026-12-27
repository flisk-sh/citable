// gel:shared mcp-count/counter.js b6c5694d
// How many MCP tool calls were made, kept in one SQLite-backed Durable Object: one total per tool name and nothing
// else (no address, argument, URL or user data). A counter that fails never fails the call it was counting.

export class CallCounter {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS calls (tool TEXT PRIMARY KEY, n INTEGER NOT NULL)');
  }

  // POST ?tool=<name> adds one; GET answers {"made": N}, the sum over the tools.
  // The total is read once and then kept in memory, so a page that asks for it again and again reads no rows: every Durable Object
  // of the account shares 5 million a day.
  async fetch(request) {
    if (request.method === 'POST') {
      this.sql.exec('INSERT INTO calls (tool, n) VALUES (?, 1) ON CONFLICT(tool) DO UPDATE SET n = n + 1', new URL(request.url).searchParams.get('tool'));
      if (this.made !== undefined) this.made += 1;
      return new Response(null, { status: 204 });
    }
    this.made ??= [...this.sql.exec('SELECT COALESCE(SUM(n), 0) AS made FROM calls')][0]?.made;
    return Response.json({ made: this.made });
  }
}

const stub = (namespace) => namespace.get(namespace.idFromName('calls'));

export async function addCall(namespace, tool) {
  try {
    await stub(namespace).fetch(`https://counter/?tool=${encodeURIComponent(tool)}`, { method: 'POST' });
  } catch (error) {
    console.error(error);
  }
}

// The total, or undefined when it cannot be read: a failure must not look like zero calls.
export async function totalCalls(namespace) {
  try {
    const { made } = await (await stub(namespace).fetch('https://counter/')).json();
    return typeof made === 'number' ? made : undefined;
  } catch (error) {
    console.error(error);
    return undefined;
  }
}

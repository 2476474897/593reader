import http from 'http';

export interface McpDataProvider {
  getLibraryState: () => Record<string, any>;
}

export class ReedenMcpServer {
  private server: http.Server | null = null;
  private port = 28890;
  private host = '127.0.0.1';
  private provider: McpDataProvider;

  constructor(provider: McpDataProvider) {
    this.provider = provider;
  }

  public isRunning(): boolean {
    return this.server !== null && this.server.listening;
  }

  public getEndpoint(): string {
    return `http://${this.host}:${this.port}/mcp`;
  }

  public start(port = 28890, allowLan = false): Promise<{ running: boolean; endpoint: string; error?: string }> {
    return new Promise((resolve) => {
      if (this.server && this.server.listening) {
        resolve({ running: true, endpoint: this.getEndpoint() });
        return;
      }
      this.port = port;
      this.host = allowLan ? '0.0.0.0' : '127.0.0.1';

      this.server = http.createServer((req, res) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

        if (req.method === 'OPTIONS') {
          res.writeHead(204);
          res.end();
          return;
        }

        if (req.url === '/mcp' && req.method === 'GET') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ name: 'reeden-mcp', version: '2.0.0', status: 'ok', protocol: 'MCP Streamable HTTP' }));
          return;
        }

        if (req.url === '/mcp' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const rpc = JSON.parse(body || '{}');
              const response = this.handleRpc(rpc);
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify(response));
            } catch (err: any) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } }));
            }
          });
          return;
        }

        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not Found. Use POST /mcp' }));
      });

      this.server.on('error', (err: any) => {
        this.server = null;
        resolve({ running: false, endpoint: this.getEndpoint(), error: err.message });
      });

      this.server.listen(this.port, this.host, () => {
        resolve({ running: true, endpoint: this.getEndpoint() });
      });
    });
  }

  public stop(): Promise<{ running: boolean }> {
    return new Promise((resolve) => {
      if (!this.server) {
        resolve({ running: false });
        return;
      }
      this.server.close(() => {
        this.server = null;
        resolve({ running: false });
      });
    });
  }

  private handleRpc(rpc: any) {
    const id = rpc.id ?? null;
    const method = rpc.method;
    const state = this.provider.getLibraryState();
    const books: any[] = state.books || [];
    const annotations: any[] = state.annotations || [];
    const sessions: any[] = state.readingSessions || [];

    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          serverInfo: { name: 'reeden-mcp', version: '2.0.0' },
          capabilities: { tools: {} },
        },
      };
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          tools: [
            {
              name: 'list_books',
              description: 'List books in the Reeden local library with reading progress, author, format, and tags.',
              inputSchema: {
                type: 'object',
                properties: {
                  status: { type: 'string', enum: ['all', 'unread', 'reading', 'to_read', 'finished'] },
                },
              },
            },
            {
              name: 'search_library',
              description: 'Search books and notes in the Reeden library by keyword.',
              inputSchema: {
                type: 'object',
                properties: { query: { type: 'string' } },
                required: ['query'],
              },
            },
            {
              name: 'get_book_notes',
              description: 'Retrieve highlights and notes for a specific book or all books.',
              inputSchema: {
                type: 'object',
                properties: { bookId: { type: 'string' } },
              },
            },
            {
              name: 'get_reading_stats',
              description: 'Get reading analytics including total reading seconds, books finished, and daily sessions.',
              inputSchema: { type: 'object', properties: {} },
            },
          ],
        },
      };
    }

    if (method === 'tools/call') {
      const toolName = rpc.params?.name;
      const args = rpc.params?.arguments || {};

      if (toolName === 'list_books') {
        const filtered = books
          .filter((b) => !b.isPrivate)
          .filter((b) => !args.status || args.status === 'all' || b.status === args.status)
          .map((b) => ({
            id: b.id,
            title: b.title,
            author: b.author,
            format: b.format,
            progress: b.progress,
            status: b.status,
            tags: b.tags,
            category: b.category,
          }));
        return {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: JSON.stringify(filtered, null, 2) }] },
        };
      }

      if (toolName === 'search_library') {
        const q = String(args.query || '').toLowerCase();
        const matchedBooks = books
          .filter((b) => !b.isPrivate && (b.title.toLowerCase().includes(q) || (b.author || '').toLowerCase().includes(q)))
          .map((b) => ({ id: b.id, title: b.title, author: b.author, progress: b.progress }));
        const matchedNotes = annotations
          .filter((n) => (n.text || '').toLowerCase().includes(q) || (n.note || '').toLowerCase().includes(q))
          .map((n) => ({ id: n.id, bookId: n.bookId, text: n.text, note: n.note }));
        return {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: JSON.stringify({ books: matchedBooks, notes: matchedNotes }, null, 2) }] },
        };
      }

      if (toolName === 'get_book_notes') {
        const filtered = args.bookId ? annotations.filter((n) => n.bookId === args.bookId) : annotations;
        return {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: JSON.stringify(filtered, null, 2) }] },
        };
      }

      if (toolName === 'get_reading_stats') {
        const totalSeconds = sessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0);
        const finishedCount = books.filter((b) => b.status === 'finished').length;
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    totalBooks: books.length,
                    finishedBooks: finishedCount,
                    totalReadingMinutes: Math.round(totalSeconds / 60),
                    totalNotes: annotations.length,
                    recentSessions: sessions.slice(-14),
                  },
                  null,
                  2
                ),
              },
            ],
          },
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    };
  }
}

#!/usr/bin/env node
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const root = resolve(import.meta.dirname, "..", "dist");
/* PORT 非数字时给出可读报错，而不是让 listen 抛 RangeError；
   默认只绑本机回环，需要局域网访问时用 HOST=0.0.0.0 覆盖。 */
const portInput = Number(process.env.PORT ?? 4173);
if (!Number.isInteger(portInput) || portInput < 0 || portInput > 65535) {
  console.error(`PORT 必须是 0-65535 的整数，当前为「${process.env.PORT ?? ""}」`);
  process.exit(1);
}
const port = portInput;
const host = process.env.HOST ?? "127.0.0.1";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

/** 解析请求路径到 dist 内的文件，拒绝越界路径。 */
async function resolveFile(urlPath: string): Promise<string | null> {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }

  let filePath = resolve(root, `.${decoded}`);
  if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) return null;

  let info: Awaited<ReturnType<typeof stat>>;
  try {
    info = await stat(filePath);
  } catch {
    return null;
  }

  if (info.isDirectory()) {
    filePath = join(filePath, "index.html");
    try {
      info = await stat(filePath);
    } catch {
      return null;
    }
  }
  return info.isFile() ? filePath : null;
}

const server = createServer(async (request, response) => {
  /* 预览服务器只读：写方法一律 405，避免按 GET 语义误返回 200。 */
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { allow: "GET, HEAD", "content-type": "text/plain; charset=utf-8" });
    response.end("Method Not Allowed");
    return;
  }
  try {
    /* 畸形请求（非法百分号编码等）不能击穿预览进程 */
    const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
    const filePath = await resolveFile(pathname);

    if (!filePath) {
      response.writeHead(404, { "content-type": TYPES[".html"] });
      const notFound = createReadStream(join(root, "404.html"));
      notFound.on("error", (error) => {
        /* 产物缺 404.html 时响应头已发出，只能终止连接而非再写头 */
        console.error(`读取 404.html 失败：${String(error)}`);
        response.destroy();
      });
      notFound.pipe(response);
      return;
    }

    response.writeHead(200, {
      "content-type": TYPES[extname(filePath)] ?? "application/octet-stream"
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    const stream = createReadStream(filePath);
    stream.on("error", (error) => {
      console.error(`读取 ${filePath} 失败：${String(error)}`);
      response.destroy();
    });
    stream.pipe(response);
  } catch (error) {
    console.error(`请求处理失败：${String(error)}`);
    if (!response.headersSent)
      response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    response.end("内部错误");
  }
});

/* PORT=0 是合法值（由系统随机分配端口）：打印实际监听端口，而不是无意义的 :0 */
server.listen(port, host, () => {
  const bound = server.address();
  const shown = typeof bound === "object" && bound !== null ? bound.port : port;
  console.log(`预览：http://${host === "0.0.0.0" ? "localhost" : host}:${shown}/`);
});

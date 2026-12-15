"""Valida o frontend contra uma API e um PostgreSQL descartáveis, sem usar o .env local."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import threading
import time

ROOT = Path(__file__).resolve().parents[1]


def iniciar_api(jar, ambiente, porta, log):
    return subprocess.Popen(["java", "-Xmx256m", "-XX:ActiveProcessorCount=2", "-jar", str(jar),
                             f"--server.port={porta}", "--server.address=127.0.0.1"],
                            env=ambiente, stdout=log, stderr=subprocess.STDOUT)


def aguardar_api(validation, process, log, api_base):
    for _ in range(120):
        if process.poll() is not None:
            log.seek(0)
            raise RuntimeError("API encerrou durante a inicialização:\n" + log.read()[-3000:])
        try:
            validation.autenticar_admin(api_base)
            return
        except Exception:
            time.sleep(0.5)
    raise RuntimeError("A API não iniciou no prazo.")


def encerrar_api(process):
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=12)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


class SpaHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = Path(self.translate_path(self.path.split("?", 1)[0]))
        if not path.exists() and "." not in Path(self.path).name:
            self.path = "/index.html"
        super().do_GET()

    def log_message(self, *_args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backend", required=True, type=Path, help="Raiz do repositório backend atualizado")
    parser.add_argument("--api-port", type=int, default=8080)
    parser.add_argument("--web-port", type=int, default=8081)
    parser.add_argument("--usar-builds-existentes", action="store_true", help="Use somente após exportar web e empacotar a API atual")
    parser.add_argument("--evidencias", nargs="?", const="todas", choices=["todas", "aceite", "telas"],
                        help="Grava screenshots em docs/evidencias/imagens: todas, só as do roteiro de aceite ou só as do percurso por telas")
    parser.add_argument("--reiniciar-api", action="store_true",
                        help="Roda a suíte em duas fases e reinicia a API (mantendo o banco) entre elas, para o cenário 8")
    args = parser.parse_args()
    backend = args.backend.resolve() / "coleta-seletiva-api"
    if not (backend / "scripts/validar_api.py").is_file():
        parser.error("O backend precisa conter coleta-seletiva-api/scripts/validar_api.py.")
    if args.api_port == args.web_port:
        parser.error("API e frontend precisam de portas distintas.")
    for port in (args.api_port, args.web_port):
        with socket.socket() as probe:
            probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            probe.bind(("127.0.0.1", port))

    sys.path.insert(0, str(backend / "scripts"))
    import validar_api as validation

    api_base = f"http://localhost:{args.api_port}"
    web_base = f"http://localhost:{args.web_port}"
    env = dict(os.environ)
    env.update(CI="1", EXPO_PUBLIC_API_URL=api_base + "/api/v1",
               NODE_OPTIONS="--max-old-space-size=384", npm_config_jobs="2")
    if not args.usar_builds_existentes:
        subprocess.run(["sh", "./mvnw", "-B", "-ntp", "-T", "1", "package", "-DskipTests"],
                       cwd=backend, env=dict(env, MAVEN_OPTS="-Xmx384m -XX:ActiveProcessorCount=2"), check=True)
        subprocess.run(["npm", "run", "export:web"], cwd=ROOT, env=env, check=True)
    jar = validation.caminho_jar()
    if not (ROOT / "dist/index.html").exists():
        raise RuntimeError("Export web ausente. Execute sem --usar-builds-existentes.")

    with validation.postgres(memoria_mib=256) as (_, port, password), tempfile.TemporaryDirectory(prefix="coleta-interface-") as directory:
        spring_env = validation.ambiente_spring(port, password, validation.BANCO_TESTES)
        spring_env["APP_CORS_ALLOWED_ORIGINS"] = f"{web_base},http://127.0.0.1:{args.web_port}"
        with (Path(directory) / "api.log").open("w+") as log:
            process = iniciar_api(jar, spring_env, args.api_port, log)
            server = None
            try:
                aguardar_api(validation, process, log, api_base)
                server = ThreadingHTTPServer(("127.0.0.1", args.web_port),
                    partial(SpaHandler, directory=str(ROOT / "dist")))
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                env.update(E2E_API_URL=api_base + "/api/v1", E2E_WEB_URL=web_base,
                           E2E_ADMIN_EMAIL=validation.EMAIL_ADMIN, E2E_PASSWORD=validation.SENHA_VALIDACAO,
                           E2E_SAVE_EVIDENCE=args.evidencias or "0")
                print("API e PostgreSQL descartáveis prontos. Executando navegador em 360 px e 1366 px.", flush=True)
                if args.reiniciar_api:
                    env["E2E_ESTADO"] = str(Path(directory) / "aceite-estado.json")
                    subprocess.run(["npm", "run", "test:e2e"], cwd=ROOT, env=dict(env, E2E_FASE="antes"), check=True)
                    print("Reiniciando a API; o banco continua o mesmo.", flush=True)
                    encerrar_api(process)
                    process = iniciar_api(jar, spring_env, args.api_port, log)
                    aguardar_api(validation, process, log, api_base)
                    subprocess.run(["npx", "playwright", "test", "e2e/aceite.spec.ts"], cwd=ROOT,
                                   env=dict(env, E2E_FASE="depois"), check=True)
                else:
                    subprocess.run(["npm", "run", "test:e2e"], cwd=ROOT, env=env, check=True)
            finally:
                if server:
                    server.shutdown()
                    server.server_close()
                encerrar_api(process)


if __name__ == "__main__":
    main()

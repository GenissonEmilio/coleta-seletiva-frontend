"""Remove os artefatos temporários gerados pelo próprio projeto e mede o espaço livre.

Por padrão só lista o que seria apagado (simulação). Use --executar para apagar.
Só apaga as pastas da lista ARTEFATOS (e `tmp/` com --incluir-tmp), e só se não
estiverem versionadas no Git. Código-fonte, documentação, evidências e dados nunca
entram na lista.
"""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]

# Tudo isto é gerado por comandos do projeto e pode ser refeito: `npm run export:*`,
# `npm run test:e2e` e `expo start`.
ARTEFATOS = [
    ("dist", "exportação web"),
    ("build", "exportação Android"),
    (".expo", "cache e estado do Expo"),
    ("test-results", "resultados e traces do Playwright"),
    ("playwright-report", "relatório HTML do Playwright"),
    ("node_modules/.cache", "cache das ferramentas"),
]
RASCUNHOS = ("tmp", "rascunhos locais, ignorados pelo Git")


def tamanho(pasta: Path) -> int:
    return sum(arquivo.lstat().st_size for arquivo in pasta.rglob("*") if arquivo.is_file() or arquivo.is_symlink())


def versionada(pasta: Path) -> bool:
    saida = subprocess.run(["git", "ls-files", "--", str(pasta.relative_to(RAIZ))], cwd=RAIZ,
                           capture_output=True, text=True, check=True)
    return bool(saida.stdout.strip())


def legivel(bytes_: float) -> str:
    for unidade in ("B", "KiB", "MiB", "GiB"):
        if bytes_ < 1024 or unidade == "GiB":
            return f"{bytes_:.1f} {unidade}" if unidade != "B" else f"{int(bytes_)} B"
        bytes_ /= 1024
    return ""


def mib(bytes_: int) -> str:
    # Formato brasileiro: ponto nos milhares e vírgula nos decimais (1.601,5 MiB).
    americano = f"{bytes_ / 2**20:,.1f}"
    return americano.translate(str.maketrans(",.", ".,")) + " MiB"


def apagados_do_git() -> list[str]:
    saida = subprocess.run(["git", "ls-files", "--deleted"], cwd=RAIZ, capture_output=True, text=True, check=True)
    return saida.stdout.split()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--executar", action="store_true", help="Apaga de verdade (sem isto, só lista)")
    parser.add_argument("--incluir-tmp", action="store_true", help="Inclui também a pasta tmp/ de rascunhos locais")
    args = parser.parse_args()

    alvos = ARTEFATOS + ([RASCUNHOS] if args.incluir_tmp else [])
    existentes = []
    for nome, descricao in alvos:
        pasta = (RAIZ / nome).resolve()
        if RAIZ not in pasta.parents:
            print(f"Recusado: {nome} fica fora do projeto.", file=sys.stderr)
            return 2
        if not pasta.is_dir():
            continue
        if versionada(pasta):
            print(f"Recusado: {nome} tem arquivos versionados no Git.", file=sys.stderr)
            return 2
        existentes.append((nome, descricao, pasta, tamanho(pasta)))

    livre_antes = shutil.disk_usage(RAIZ).free
    print(f"Espaço livre antes: {mib(livre_antes)}")
    if not existentes:
        print("Nada para limpar.")
        return 0

    total = 0
    for nome, descricao, pasta, bytes_ in existentes:
        print(f"  {'apaga' if args.executar else 'apagaria':8} {nome:22} {legivel(bytes_):>10}  {descricao}")
        total += bytes_
        if args.executar:
            shutil.rmtree(pasta)
    print(f"Total: {legivel(total)}")

    if not args.executar:
        print("Simulação: nada foi apagado. Use --executar para apagar.")
        return 0

    livre_depois = shutil.disk_usage(RAIZ).free
    print(f"Espaço livre depois: {mib(livre_depois)} (variação de {mib(livre_depois - livre_antes)}; "
          "o disco também muda por outros processos)")
    perdidos = apagados_do_git()
    if perdidos:
        print(f"ATENÇÃO: arquivos versionados sumiram: {perdidos}", file=sys.stderr)
        return 1
    print("Conferido: nenhum arquivo versionado foi apagado.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

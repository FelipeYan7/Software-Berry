"""
servidor-dev.py — servidor local do frontend para desenvolvimento.

Igual ao `python -m http.server`, com uma diferença: manda o navegador
REVALIDAR cada arquivo (Cache-Control: no-cache). Sem isso, o navegador
podia continuar usando um JS/CSS antigo depois de uma alteração (pendência F1).
Arquivos que não mudaram não são baixados de novo: o servidor responde
304 (Not Modified) usando a data de modificação do arquivo.

Uso (na raiz do projeto):  python 07.frontend/servidor-dev.py 5500
"""

import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer, test
from pathlib import Path

PASTA = Path(__file__).resolve().parent


class SemCacheVelho(SimpleHTTPRequestHandler):
    # Módulos .js precisam do tipo certo para o navegador aceitar "import".
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript; charset=utf-8"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 5500
    test(HandlerClass=partial(SemCacheVelho, directory=str(PASTA)), ServerClass=ThreadingHTTPServer, port=porta)

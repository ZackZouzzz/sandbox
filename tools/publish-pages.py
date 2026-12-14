"""Publish committed game assets or refresh just the X5 address on gh-pages."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PAGES = 'https://zackzouzzz.github.io'
REF = 'refs/heads/gh-pages'


def current_origin():
    command = ('unit=sanguo-demo-preview.service; systemctl --user is-active --quiet "$unit" && '
               'id=$(systemctl --user show -p InvocationID --value "$unit") && test -n "$id" && '
               'journalctl --user -u "$unit" _SYSTEMD_INVOCATION_ID="$id" --no-pager | '
               'grep -Eo "https://[a-z0-9-]+[.]trycloudflare[.]com" | grep -v "//api[.]" | tail -1')
    origin = subprocess.check_output(['ssh', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
                                      'X5', command], text=True).strip()
    if not re.fullmatch(r'https://[a-z0-9-]+\.trycloudflare\.com', origin):
        raise RuntimeError('X5 tunnel unavailable')
    check = subprocess.check_output(['curl', '-fsS', '--retry', '2', '--max-time', '12', '-i',
                                     '-X', 'OPTIONS', '-H', 'Origin: ' + PAGES,
                                     '-H', 'Access-Control-Request-Method: POST', origin + '/api/trial'])
    if ('access-control-allow-origin: ' + PAGES).encode() not in check.lower().splitlines():
        raise RuntimeError('X5 preflight failed')
    return origin


def publish(index, refresh, duels_only=False):
    def git(*args, data=None):
        return subprocess.check_output(['git', '-c', 'safe.directory=' + ROOT.as_posix(), *args],
                                       cwd=ROOT, env=dict(os.environ, GIT_INDEX_FILE=index), input=data)

    origin = None if duels_only else current_origin()
    parent = []
    if git('ls-remote', 'github', REF).strip():
        git('fetch', 'github', REF)
        parent = ['-p', git('rev-parse', 'FETCH_HEAD').decode().strip()]
    if (refresh or duels_only) and not parent:
        raise RuntimeError('Publish the full site first')
    if refresh or duels_only:
        git('read-tree', parent[1])
    else:
        html = git('show', 'HEAD:dist/index.html') + git('show', 'HEAD:dist/battlefield.html')
        assets = set(re.findall(rb'assets/index-[\w-]+\.(?:js|css)', html))
        entries = []
        for line in git('ls-tree', '-rz', 'HEAD:dist').split(b'\0'):
            if not line:
                continue
            name = line.split(b'\t', 1)[1]
            if name.startswith(b'assets/index-') and name not in assets:
                continue
            if name.startswith((b'assets/', b'shudao/', b'shudao-art/')) or name in (
                    b'index.html', b'battlefield.html', b'map.jpg', b'world-map.jpg'):
                entries.append(line)
        git('update-index', '-z', '--index-info', data=b'\0'.join(entries) + b'\0')
        if not assets or not assets.issubset(set(git('ls-files').splitlines())):
            raise RuntimeError('Incomplete dist')

    def put(name, data):
        blob = git('hash-object', '-w', '--stdin', data=data).decode().strip()
        git('update-index', '--add', '--cacheinfo', '100644', blob, name)

    if not refresh:
        if duels_only:
            existing = git('ls-files', '-z', '--', 'duels/')
            if existing:
                git('update-index', '--force-remove', '-z', '--stdin', data=existing)
        git('read-tree', '--prefix=duels/', 'HEAD:public/duels')
    if not duels_only:
        put('.nojekyll', b'')
        put('x5.json', json.dumps(dict(origin=origin)).encode())
        html = git('show', ':index.html').decode()
        html = re.sub(r'href="(?:\.|https://[\w-]+\.trycloudflare\.com)/downloads/', 'href="' + origin + '/downloads/', html)
        html = re.sub(r'下载安卓原生版 0\.42\.0(?:（仅本地试玩）)*', '下载安卓原生版 0.42.0（仅本地试玩）', html)
        put('index.html', html.encode())
    tree = git('write-tree').decode().strip()
    if parent and git('rev-parse', parent[1] + '^{tree}').decode().strip() == tree:
        print('Pages already current')
        return
    commit = git('commit-tree', tree, *parent, '-m', 'Refresh X5 endpoint' if refresh else
                 'Publish Sanguo from ' + git('rev-parse', '--short', 'HEAD').decode().strip()).decode().strip()
    git('push', 'github', commit + ':' + REF)
    print(PAGES + '/sandbox/', commit)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group()
    options.add_argument('--refresh-x5', action='store_true', help='Keep published code and only update tunnel URL')
    options.add_argument('--duels-only', action='store_true', help='Update only the two standalone battle trials')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        publish(os.path.join(temp, 'index'), args.refresh_x5, args.duels_only)

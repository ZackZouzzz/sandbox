"""Verify the live X5 release or atomically publish the built game with an optional signed APK."""
import argparse
import hashlib
import re
import subprocess
import tarfile
import tempfile
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
SERVER_FILES = ('server.cjs', 'launch.cjs', 'trial.cjs', 'identity.cjs', 'backup.cjs',
                'verify-backup.cjs', 'corridor.cjs', 'engine/game.cjs')
BASE = '/home/zouch/sanguo-demo'
OPTIONS = ['-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes']


def remote(command):
    return subprocess.check_output(['ssh', *OPTIONS, 'X5', command], text=True).strip()


def digest(file):
    with file.open('rb') as data:
        sha = hashlib.sha256()
        for chunk in iter(lambda: data.read(1024 * 1024), b''):
            sha.update(chunk)
        return sha.hexdigest()


def current():
    folder = remote(f'readlink -f {BASE}/public-current')
    if not re.fullmatch(re.escape(BASE) + '/releases/[a-f0-9]{64}/dist', folder):
        raise ValueError('X5 当前版本目录无效')
    return folder


def switch(folder, expected):
    remote(f'set -eu; cd {BASE}; exec 9>.publish.lock; flock -x 9; '
           f'test "$(readlink -f public-current)" = {expected}; ln -s {folder} public-game-$$; '
           'mv -Tf public-game-$$ public-current; systemctl --user restart sanguo-demo.service')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--publish', action='store_true', help='Publish local build. Default verifies X5.')
    args = parser.parse_args()
    dist = ROOT / 'dist'
    manifest = ElementTree.parse(ROOT / 'android/AndroidManifest.xml').getroot()
    version = manifest.get('{http://schemas.android.com/apk/res/android}versionName')
    if not re.fullmatch(r'\d+\.\d+\.\d+', version or ''):
        raise ValueError('安卓版本号无效')
    apk_name = f'sanguo-native-{version}.apk'
    apk = ROOT / 'android/release' / apk_name
    index = (dist / 'index.html').read_text(encoding='utf-8')
    include_apk = 'id="android-update"' in index
    if include_apk and 'downloads/' + apk_name not in index:
        raise ValueError('先构建网页，让下载入口与安卓清单一致')
    expected = {'dist/index.html': digest(dist / 'index.html')}
    if include_apk:
        expected['dist/downloads/' + apk_name] = digest(apk)
    assets = set(re.findall(r'assets/index-[\w-]+\.(?:js|css)', index + (dist / 'battlefield.html').read_text(encoding='utf-8')))
    for name in assets:
        expected['dist/' + name] = digest(dist / name)
    for name in SERVER_FILES:
        expected['deploy/' + name] = digest(ROOT / 'deploy' / name)

    def verify(folder):
        root = folder.removesuffix('/dist')
        files = ' '.join(root + '/' + name for name in expected)
        actual = remote(f'test "$(readlink -f {BASE}/public-current)" = {folder} && sha256sum ' + files).splitlines()
        if [line.split()[0] for line in actual] != list(expected.values()):
            raise RuntimeError('X5 的网页、规则、服务端或安装包与本地构建不一致')
        remote('systemctl --user is-active --quiet sanguo-demo.service && '
               'curl --retry 8 --retry-connrefused -fsS -o /dev/null http://127.0.0.1:8078/')
        print('X5 在线文件校验通过', version if include_apk else '网页与云端')

    old = current()
    if not args.publish:
        verify(old)
        return
    with tempfile.TemporaryDirectory(prefix='sanguo-release-') as scratch:
        archive = Path(scratch) / 'release.tar.gz'
        with tarfile.open(archive, 'w:gz', compresslevel=5) as out:
            for file in dist.rglob('*'):
                if not file.is_file():
                    continue
                name = file.relative_to(dist).as_posix()
                if (name.startswith('downloads/') and name.endswith('.apk')) or (name.startswith('assets/index-') and name not in assets):
                    continue
                out.add(file, arcname='dist/' + name)
            if include_apk:
                out.add(apk, arcname='dist/downloads/' + apk_name)
            for name in SERVER_FILES:
                out.add(ROOT / 'deploy' / name, arcname='deploy/' + name)
        checksum = digest(archive)
        release = f'{BASE}/releases/{checksum}'
        candidate = release + '/dist'
        if old == candidate:
            verify(old)
            return
        subprocess.run(['scp', '-q', *OPTIONS, str(archive), 'X5:' + release + '.tar.gz'], check=True)
        remote(f'set -eu; test "$(sha256sum {release}.tar.gz | cut -c1-64)" = {checksum}; '
               f'mkdir -p {release}; tar -xzf {release}.tar.gz -C {release}; '
               f'test -s {release}/dist/shudao/assets/main/index.js; test -s {release}/dist/shudao-art/world-tiles.json')
        try:
            switch(candidate, old)
            verify(candidate)
        except BaseException:
            if current() == candidate:
                switch(old, candidate)
            raise


if __name__ == '__main__':
    main()

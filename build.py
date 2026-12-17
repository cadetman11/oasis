#!/usr/bin/env python3
"""Builds Oasis by Caravan Games into dist/ for Mac, Windows and Linux:  python3 build.py [mac win linux]
The app is the folder app/. It runs on Electron; put each system's Electron zip, from
github.com/electron/electron/releases, in vendor/darwin-arm64, vendor/win32-x64 and vendor/linux-x64.
Run on a Mac (the icon and the Mac app are made with its tools)."""
import glob
import json
import os
import plistlib
import shutil
import struct
import subprocess
import time
import sys
import tempfile
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
APP, DIST, STORE = os.path.join(HERE, 'app'), os.path.join(HERE, 'dist'), os.path.join(HERE, 'store')
with open(os.path.join(APP, 'package.json')) as f:
    VERSION = json.load(f)['version']
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


def electron(folder):
    found = sorted(glob.glob(os.path.join(HERE, 'vendor', folder, 'electron-v*.zip')))
    if not found:
        raise SystemExit(f'No Electron zip in vendor/{folder}')
    return found[-1]


def icons(work):
    """The camel logo: app/icon.png is the source. On a Mac with Chrome the SVG is drawn fresh."""
    png = os.path.join(work, 'icon.png')
    if os.path.exists(CHROME):
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', f'--user-data-dir={work}/profile', '--window-size=512,512',
                        '--default-background-color=00000000', f'--screenshot={png}', 'file://' + os.path.join(HERE, 'src', 'icon.svg')],
                       check=True, capture_output=True, timeout=90)
    else:
        shutil.copy(os.path.join(APP, 'icon.png'), png)
    icns = None
    if sys.platform == 'darwin' and shutil.which('iconutil'):
        iconset = os.path.join(work, 'icon.iconset')
        os.makedirs(iconset)
        for size in (16, 32, 128, 256):
            for scale in (1, 2):
                name = f'icon_{size}x{size}' + ('@2x' if scale == 2 else '') + '.png'
                subprocess.run(['sips', '-z', str(size * scale), str(size * scale), png, '--out', os.path.join(iconset, name)],
                               check=True, capture_output=True)
        icns = os.path.join(work, 'icon.icns')
        subprocess.run(['iconutil', '-c', 'icns', iconset, '-o', icns], check=True)
    shutil.copy(png, os.path.join(APP, 'icon.png'))
    return png, icns


def mac(icns, work):
    out = os.path.join(work, 'mac')   # the app is left only inside the installer, not as another copy on this Mac
    os.makedirs(out)
    subprocess.run(['ditto', '-x', '-k', electron('darwin-arm64'), out], check=True)
    bundle = os.path.join(out, 'Oasis by Caravan Games.app')
    os.rename(os.path.join(out, 'Electron.app'), bundle)
    for extra in os.listdir(out):
        if extra != 'Oasis by Caravan Games.app':
            path = os.path.join(out, extra)
            shutil.rmtree(path) if os.path.isdir(path) else os.remove(path)
    resources = os.path.join(bundle, 'Contents', 'Resources')
    os.remove(os.path.join(resources, 'default_app.asar'))
    shutil.copytree(APP, os.path.join(resources, 'app'))
    shutil.copytree(STORE, os.path.join(resources, 'app', 'store'))
    shutil.copy(icns, os.path.join(resources, 'electron.icns'))
    info = os.path.join(bundle, 'Contents', 'Info.plist')
    with open(info, 'rb') as f:
        plist = plistlib.load(f)
    plist.update(CFBundleName='Oasis by Caravan Games', CFBundleDisplayName='Oasis by Caravan Games', CFBundleIdentifier='games.caravan.oasis',
                 CFBundleShortVersionString=VERSION, CFBundleVersion=VERSION)
    plist.pop('ElectronAsarIntegrity', None)
    with open(info, 'wb') as f:
        plistlib.dump(plist, f)
    subprocess.run(['codesign', '--force', '--deep', '--sign', '-', bundle], check=True, capture_output=True)
    os.symlink('/Applications', os.path.join(out, 'Applications'))   # to drag the launcher onto
    dmg = os.path.join(DIST, 'Oasis-Setup.dmg')
    for attempt in range(1, 4):   # hdiutil sometimes fails once on a busy runner; try again
        if os.path.exists(dmg):
            os.remove(dmg)
        r = subprocess.run(['hdiutil', 'create', '-volname', 'Oasis by Caravan Games', '-srcfolder', out, '-ov', '-format', 'ULMO', dmg],
                           capture_output=True, text=True)
        if r.returncode == 0:
            break
        print('hdiutil attempt', attempt, 'failed:', r.stderr.strip())
        time.sleep(5)
    else:
        raise SystemExit('hdiutil create failed after 3 attempts')


def english_only(tree):
    """English is the only language the launcher has. Leaving out Electron's others keeps Windows under 100 MB."""
    for extra in glob.glob(os.path.join(tree, 'locales', '*')):
        if os.path.basename(extra) != 'en-US.pak':
            os.remove(extra)


def small(work):
    """The same Windows and Linux downloads packed tighter. GitHub refuses ordinary files of 100 MB or more."""
    for name, out, how in (('Windows', 'Oasis-Windows.7z', ['--format', '7zip', '--options', '7zip:compression=lzma1,7zip:compression-level=9', '-cf']),
                           ('Linux', 'Oasis-Linux.tar.xz', ['--options', 'xz:compression-level=9', '-cJf'])):
        tree = os.path.join(work, 'small-' + name)
        os.makedirs(tree)
        # bsdtar reads the zip itself, so programs stay marked as programs
        subprocess.run(['bsdtar', '-xf', os.path.join(DIST, f'Oasis-{name}.zip'), '-C', tree], check=True)
        if name == 'Windows':
            english_only(os.path.join(tree, 'Oasis'))
        target = os.path.join(DIST, out)
        subprocess.run(['bsdtar', *how, target, '-C', tree, 'Oasis'], check=True, env={**os.environ, 'COPYFILE_DISABLE': '1'})
        if os.path.getsize(target) >= 100 * 1024 * 1024:
            print(f'{out} is 100 MB or more: GitHub will refuse it.')


def windows(png, work):
    """One setup file, made with NSIS. It installs for the person running it, without an administrator."""
    found = glob.glob(os.path.join(HERE, 'vendor', 'nsis', '**', 'mac', 'makensis'), recursive=True)
    if not found:
        for guess in (shutil.which('makensis'), r'C:\Program Files (x86)\NSIS\makensis.exe', r'C:\Program Files\NSIS\makensis.exe'):
            if guess and os.path.exists(guess):
                found = [guess]
                break
    if not found:
        print('No NSIS found, so the Windows setup file was not made.')
        return
    tree = os.path.join(work, 'win')
    with zipfile.ZipFile(os.path.join(DIST, 'Oasis-Windows.zip')) as z:
        z.extractall(tree)
    english_only(os.path.join(tree, 'Oasis'))
    with open(png, 'rb') as f:
        picture = f.read()
    icon = os.path.join(work, 'icon.ico')   # an .ico can hold a PNG as it is
    with open(icon, 'wb') as f:
        f.write(struct.pack('<HHHBBBBHHII', 0, 1, 1, 0, 0, 0, 0, 1, 32, len(picture), 22) + picture)
    env = dict(os.environ)
    if os.sep in found[0] and 'vendor' in found[0]:
        env['NSISDIR'] = os.path.dirname(os.path.dirname(found[0]))
    subprocess.run([found[0], '-V2', f'-DSOURCE={os.path.join(tree, "Oasis")}', f'-DICON={icon}', f'-DVERSION={VERSION}',
                    f'-DTARGET={os.path.join(DIST, "Oasis-Setup.exe")}', os.path.join(HERE, 'src', 'installer.nsi')],
                   check=True, env=env)


def repack(source, target, rename, extras=()):
    """Copy an Electron zip into ours: our app added, the program renamed, file permissions kept."""
    with zipfile.ZipFile(source) as old, zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as new:
        for item in old.infolist():
            if item.filename == 'resources/default_app.asar':
                continue
            data = old.read(item)
            item.filename = 'Oasis/' + rename.get(item.filename, item.filename)
            item.compress_type = zipfile.ZIP_DEFLATED
            new.writestr(item, data)
        for root, _, files in os.walk(APP):
            for name in sorted(files):
                path = os.path.join(root, name)
                new.write(path, 'Oasis/resources/app/' + os.path.relpath(path, APP).replace(os.sep, '/'))
        for root, _, files in os.walk(STORE):
            for name in sorted(files):
                path = os.path.join(root, name)
                new.write(path, 'Oasis/resources/app/store/' + os.path.relpath(path, STORE).replace(os.sep, '/'))
        for name, text, mode in extras:
            item = zipfile.ZipInfo('Oasis/' + name, (2026, 1, 1, 0, 0, 0))
            item.external_attr, item.compress_type = (0o100000 | mode) << 16, zipfile.ZIP_DEFLATED
            new.writestr(item, text)


INSTALL = '''#!/bin/sh
# Adds Oasis by Caravan Games to your applications menu. Run it again if you move this folder.
here="$(cd "$(dirname "$0")" && pwd)"
menu="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$menu"
cat > "$menu/oasis.desktop" <<END
[Desktop Entry]
Type=Application
Name=Oasis by Caravan Games
Exec="$here/oasis"
Icon=$here/resources/app/icon.png
Categories=Game;
Terminal=false
END
echo "Oasis by Caravan Games is in your applications menu."
'''


def main(wanted):
    os.makedirs(DIST, exist_ok=True)
    with tempfile.TemporaryDirectory() as work:
        png, icns = icons(work)
        if 'mac' in wanted:
            if not icns:
                raise SystemExit('The Mac app needs macOS tools (sips, iconutil).')
            mac(icns, work)
        if 'win' in wanted:
            repack(electron('win32-x64'), os.path.join(DIST, 'Oasis-Windows.zip'), {'electron.exe': 'Oasis.exe'})
            windows(png, work)
        if 'linux' in wanted:
            repack(electron('linux-x64'), os.path.join(DIST, 'Oasis-Linux.zip'), {'electron': 'oasis'},
                   [('install.sh', INSTALL, 0o755)])
        if 'win' in wanted and 'linux' in wanted:
            small(work)
        shutil.copy(png, os.path.join(DIST, 'icon.png'))


if __name__ == '__main__':
    main(sys.argv[1:] or ['mac', 'win', 'linux'])

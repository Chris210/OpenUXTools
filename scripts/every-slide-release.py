"""Prepend one signed Sparkle release and its plain-language notes to the website feed.
Run from the repo root after generate_appcast in a separate staging folder:
python3 scripts/every-slide-release.py staging/appcast.xml staging/notes.txt
Commit the updated appcast.xml and its new ZIP together.
"""
import sys
from pathlib import Path
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit
from shutil import copyfile

ns = 'http://www.andymatuschak.org/xml-namespaces/sparkle'
ET.register_namespace('sparkle', ns)
sparkle = '{' + ns + '}'
source, note_file = map(Path, sys.argv[1:])
dest = Path('site/public/updates/every-slide/appcast.xml')
history = ET.parse(dest)
channel = history.find('channel')
new = ET.parse(source).find('channel/item')
notes = note_file.read_text(encoding='utf-8').strip()
if not notes or new is None:
    sys.exit('Provide release notes and a generated Sparkle item.')
build = int(new.findtext(sparkle + 'version'))
version = new.findtext(sparkle + 'shortVersionString')
if not version or build <= max(int(i.findtext(sparkle + 'version')) for i in channel.findall('item')):
    sys.exit('Expected a newer build with a version number.')
entry = new.find('enclosure')
url = entry.get('url')
name = Path(urlsplit(url).path).name
if not name.endswith('.zip') or url != 'https://chris210.github.io/OpenUXTools/updates/every-slide/' + name:
    sys.exit('Unexpected update URL.')
archive = source.with_name(name)
target = dest.with_name(name)
if target.exists() or not entry.get(sparkle + 'edSignature') or archive.stat().st_size != int(entry.get('length')):
    sys.exit('Check ZIP, signature, file size and release name.')
for child in list(new):
    if child.tag in ('description', sparkle + 'releaseNotesLink'):
        new.remove(child)
ET.SubElement(new, 'description', {sparkle + 'format': 'plain-text'}).text = notes
channel.insert(list(channel).index(channel.find('item')), new)
ET.indent(history, space='    ')
copyfile(archive, target)
history.write(dest, encoding='utf-8', xml_declaration=True)
print('Prepared Every Slide', version, 'build', build)

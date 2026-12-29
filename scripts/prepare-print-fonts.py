"""Maintainer utility. Pass a Google Fonts ofl/ directory containing the five Writer families.
Requires fontTools. The server ships static Latin subsets and does not run this script.
"""
from pathlib import Path
import shutil
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

target = Path(__file__).resolve().parents[1] / 'server' / 'fonts'
for index, family in enumerate(('newsreader', 'eb-garamond', 'lora', 'merriweather', 'inter'), 1):
    origin = Path(sys.argv[1]) / family.replace('-', '')
    folder = target / family
    folder.mkdir(exist_ok=True, parents=True)
    shutil.copyfile(origin / 'OFL.txt', folder / 'OFL.txt')
    for style, weight in [('Regular', 400), ('Italic', 400), ('Bold', 700)]:
        path, = [file for file in origin.glob('*.ttf') if ('Italic' in file.name) == (style == 'Italic')]
        font = TTFont(path, recalcTimestamp=False)
        axes = {axis.axisTag: axis.defaultValue for axis in font['fvar'].axes}
        axes['wght'] = weight
        instantiateVariableFont(font, axes, inplace=True)
        options = subset.Options()
        options.hinting = False
        options.layout_features = []
        options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
        cutter = subset.Subsetter(options)
        cutter.populate(unicodes=subset.parse_unicodes('0-024F,0300-036F,1E00-1EFF,2000-206F,20A0-20CF,2100-214F,2190-21FF,2212'))
        cutter.subset(font)
        name = f'GWPrint{index}'
        for entry in font['name'].names:
            renamed = {1:name, 2:style, 3:name+'-'+style, 4:name+' '+style, 6:name+'-'+style}
            if entry.nameID in renamed:
                entry.string = renamed[entry.nameID].encode(entry.getEncoding())
        # jsPDF consumes simple TrueType outlines and metrics only.
        for table in ('GDEF','GSUB','GPOS','STAT','DSIG'):
            if table in font:
                del font[table]
        font.save(folder / (style + '.ttf'))

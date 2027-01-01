/* A doc's pictures through an agent's edit: shown as lines of text, and back as the same pictures. */
const { blocksToMarkdown } = require('../Modules/Pages/helpers/blocksToMarkdown');
const { withPictures } = require('../Modules/Pages/helpers/pagePictures');
const { markdownToBlocks } = require('../Modules/Pages/helpers/markdownBlocks');

const para = (text) => ({ type: 'paragraph', data: { text } });
const picture = (id, caption, file = `pages/1/${id}.png`) => ({ id, type: 'image', data: { key: file, url: '', caption } });
const webPicture = (id, caption, url) => ({ id, type: 'image', data: { url, caption } });

const CHART = picture('chart', 'Chart');
const PLAIN = picture('plain', '');
const edit = (text, held) => withPictures(text, held, markdownToBlocks);
const edited = (text, held) => edit(text, held).blocks;

describe('the lines a doc\'s pictures are shown as', () => {
    test('name each picture apart, however many share a caption', () => {
        const held = [CHART, PLAIN, picture('b', 'Chart'), picture('c', 'Chart (2)'), picture('d', ' Chart '), picture('e')];
        const lines = blocksToMarkdown(held).split('\n\n');
        expect(lines).toEqual(['[Image: Chart]', '[Image]', '[Image: Chart (2)]', '[Image: Chart (2) (2)]', '[Image: Chart (3)]', '[Image (2)]']);
        expect(edited(lines.join('\n\n'), held)).toEqual(held);
    });

    test('stay quick to number when a doc holds thousands without a caption', () => {
        const held = Array.from({ length: 5000 }, (_, i) => picture(`p${i}`));
        expect(new Set(blocksToMarkdown(held).split('\n\n')).size).toBe(5000);
    });
});

describe('a picture\'s line in the text an agent sends', () => {
    test('is that picture again, with the id its comments are pinned to, where the agent put it', () => {
        expect(edited('Intro\n\n[Image: Chart]\n\n# Results\n\n[Image]', [PLAIN, CHART])).toEqual([
            para('Intro'), CHART, { type: 'header', data: { text: 'Results', level: 1 } }, PLAIN,
        ]);
    });

    test.each([
        ['lines of a paragraph', 'Before\n[Image: Chart]\nAfter', [para('Before'), CHART, para('After')]],
        ['a list', '- one\n- two\n[Image: Chart]', [{ type: 'list', data: { style: 'unordered', items: [{ content: 'one', items: [] }, { content: 'two', items: [] }] } }, CHART]],
        ['an item of a list, indented under it', '- one\n  [Image: Chart]', [{ type: 'list', data: { style: 'unordered', items: [{ content: 'one', items: [] }] } }, CHART]],
        ['a rule, which would make it a heading', '[Image: Chart]\n---', [CHART, { type: 'delimiter', data: {} }]],
        ['Windows line ends', 'Before\r\n[Image: Chart]  \r\nAfter', [para('Before'), CHART, para('After')]],
    ])('is the picture next to %s', (_where, text, blocks) => {
        expect(edited(text, [CHART])).toEqual(blocks);
    });

    test.each([
        'Load & <b>torque</b>, "peak"', '5 *of* 9 `runs`', 'a_b_c [x] (y)', '- not a list', '1. not one', 'see https://example.test/a?b=1&c=2',
    ])('is the picture when its caption is %s', (caption) => {
        const held = [picture('p', caption), webPicture('w', caption, 'https://example.test/a b(c).png?x=1&y=2')];
        expect(edited(blocksToMarkdown(held), held)).toEqual(held);
    });

    test('is the picture when the picture is kept inside the doc or has an address no link may have', () => {
        const held = [webPicture('a', 'Shot', 'data:image/png;base64,AAAA'), webPicture('b', 'Relative', '/files/b.png')];
        expect(edited(blocksToMarkdown(held), held)).toEqual(held);
    });

    test('is a second copy without the first one\'s id when it is sent twice', () => {
        expect(edited('[Image: Chart]\n\n[Image: Chart]', [CHART])).toEqual([CHART, { type: 'image', data: CHART.data }]);
    });
});

describe('what stays text', () => {
    test('a line that names no picture of this doc', () => {
        expect(edited('[Image: Other]\n\n[Image: chart]', [CHART])).toEqual([para('[Image: Other]'), para('[Image: chart]')]);
        expect(edited('[Image: Chart]', [])).toEqual([para('[Image: Chart]')]);
    });

    test('a line among other words, and one in code, which is kept as it was written', () => {
        expect(edited('See [Image: Chart] above', [CHART])).toEqual([para('See [Image: Chart] above')]);
        const code = 'a\n[Image: Chart]\n```js\n[Image: Chart]\nb';
        expect(edited(`\`\`\`\`\n${code}\n\`\`\`\`\n\n[Image: Chart]`, [CHART])).toEqual([{ type: 'code', data: { code } }, CHART]);
        expect(edited('```one line```\n[Image: Chart]', [CHART]).pop()).toEqual(CHART);
    });
});

test('the pictures whose line was left out are named', () => {
    const held = [CHART, PLAIN, picture('b', 'Chart')];
    expect(edit('[Image: Chart (2)]\n\nWords', held).leftOut).toEqual(['[Image: Chart]', '[Image]']);
    expect(edit(blocksToMarkdown(held), held).leftOut).toEqual([]);
});

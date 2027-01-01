'use strict';

const { picturesByLine } = require('./blocksToMarkdown');

const FENCE = /^\s*(`{3,}|~{3,})([^`]*)$/;

/* Each line that names a picture, outside code, as a paragraph of its own: the list or the words above it would take it in. */
const setApart = (text, pictures) => {
    let fence = '';
    return text.split(/\r?\n/).map((line) => {
        const [, run, rest] = line.match(FENCE) || [];
        if (run && !fence) fence = run;
        else if (run && run.startsWith(fence) && !rest.trim()) fence = '';
        return !fence && pictures.has(line.trim()) ? `\n${line.trim()}\n` : line;
    }).join('\n');
};

/* An agent is shown a picture as a line of text and can send nothing but text, so the line it sends back is the
 * picture again. Only a picture among `held`, the doc's own blocks, can come back this way: no line names another file. */
const withPictures = (text, held, toBlocks) => {
    const pictures = picturesByLine(held);
    const byText = new Map([...pictures].map(([line, picture]) => [toBlocks(line)[0].data.text, picture]));
    const kept = new Set();
    const blocks = toBlocks(setApart(text, pictures)).map((block) => {
        const picture = block.type === 'paragraph' && byText.get(block.data.text);
        if (!picture) return block;
        if (kept.has(picture)) return { type: picture.type, data: picture.data };
        kept.add(picture);
        return picture;
    });
    return { blocks, leftOut: [...pictures].filter(([, picture]) => !kept.has(picture)).map(([line]) => line) };
};

module.exports = { withPictures };

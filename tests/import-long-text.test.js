const { MAX_TEXT_LENGTH, MAX_TEXT_LINES, cutLongText } = require('../Modules/Importers/helpers/importedText');
const { descriptionBlockFrom, MAX_BLOCKS } = require('../Modules/Tasks/helpers/descriptionBlock');
const { LIMITS, cleanDescription } = require('../Modules/Tasks/helpers/cleanRichText');

const cut = (row) => {
    const named = cutLongText([row]);
    return { row, named };
};

describe('the length of an imported text', () => {
    it('is left alone up to the limit, whatever the text is', () => {
        const whole = 'é'.repeat(MAX_TEXT_LENGTH);
        const { row, named } = cut({ TaskName: 'Long', rawDescription: whole, comments: [{ text: whole }] });
        expect(row.rawDescription).toBe(whole);
        expect(row.comments[0].text).toBe(whole);
        expect(named).toEqual([]);
        expect(cut({ TaskName: 'Bare' }).row).toEqual({ TaskName: 'Bare' });
    });

    it('is cut past the limit and names the task, once for all its texts', () => {
        const { row, named } = cut({ TaskName: 'Too long', rawDescription: 'd'.repeat(MAX_TEXT_LENGTH + 1), comments: [{ text: 'short' }, { text: 'c'.repeat(MAX_TEXT_LENGTH + 1) }] });
        expect(row.rawDescription).toHaveLength(MAX_TEXT_LENGTH);
        expect(row.comments.map((comment) => comment.text.length)).toEqual([5, MAX_TEXT_LENGTH]);
        expect(named).toEqual([{ TaskName: 'Too long', reason: 'TEXT_CUT' }]);
    });

    it('never ends in half an emoji', () => {
        const { row } = cut({ TaskName: 'Emoji', rawDescription: `${'a'.repeat(MAX_TEXT_LENGTH - 1)}😀` });
        expect(row.rawDescription).toBe('a'.repeat(MAX_TEXT_LENGTH - 1));
    });

    it('is cut where the editor could not hold another line, and the task can still be edited', () => {
        const lines = Array.from({ length: MAX_TEXT_LINES + 5 }, (_, index) => `l${index}`);
        const { row, named } = cut({ TaskName: 'Many lines', rawDescription: lines.join('\n\n') });
        expect(row.rawDescription).toBe(lines.slice(0, MAX_TEXT_LINES).join('\n\n'));
        expect(named).toHaveLength(1);

        const descriptionBlock = descriptionBlockFrom(row.rawDescription);
        expect(descriptionBlock.blocks).toHaveLength(MAX_TEXT_LINES);
        expect(() => cleanDescription({ descriptionBlock, rawDescription: row.rawDescription })).not.toThrow();
    });
});

it('the block builder holds as many blocks as the editor may save', () => {
    expect(MAX_BLOCKS).toBe(LIMITS.blocks);
});

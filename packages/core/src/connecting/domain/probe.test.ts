import { combineAnswers, type OriginAnswer } from './probe';

const info = { apiVersion: '1.0.0', serverVersion: '0.1.0', installationType: 'home' } as const;
const magnest: OriginAnswer = { kind: 'magnest', info };

describe('EXT-CONN-1: combining the answers of an address', () => {
  it('finds the first Magnest server', () => {
    expect(
      combineAnswers([
        { origin: 'https://nas', answer: { kind: 'no-answer' } },
        { origin: 'http://nas', answer: magnest },
      ]),
    ).toEqual({ kind: 'found', origin: 'http://nas', info });
  });

  it('says "not Magnest" when something answered that is not Magnest', () => {
    expect(
      combineAnswers([
        { origin: 'https://nas', answer: { kind: 'no-answer' } },
        { origin: 'http://nas', answer: { kind: 'not-magnest' } },
      ]),
    ).toEqual({ kind: 'not-magnest' });
  });

  it('says "nothing answers" when no origin answered', () => {
    expect(combineAnswers([{ origin: 'https://nas', answer: { kind: 'no-answer' } }])).toEqual({
      kind: 'nothing-answers',
    });
  });
});

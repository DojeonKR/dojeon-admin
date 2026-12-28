'use client';

import {
  countBlanks,
  itemProblem,
  newKey,
  PRACTICE_KIND_LABELS,
  type CardDraft,
  type ExtraQuestionDraft,
  type ItemDraft,
  type LineDraft,
  type MaterialDraft,
  type PracticeKind,
  type SectionDraft,
} from '@/lib/lesson-draft';

type Update<T> = (change: (next: T) => void) => void;

function move<T>(list: T[], index: number, delta: number) {
  const [entry] = list.splice(index, 1);
  list.splice(index + delta, 0, entry);
}

/** 내용 길이에 맞춰 늘어나는 입력창 */
function TextField({
  label,
  value,
  onChange,
  rtl = false,
  required = false,
  className = '',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rtl?: boolean;
  required?: boolean;
  className?: string;
}) {
  return (
    <textarea
      rows={1}
      dir={rtl ? 'rtl' : undefined}
      className={`inline-field ${className} ${required && !value.trim() ? 'missing' : ''}`}
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function RowButtons({
  label,
  index,
  length,
  onMove,
  onRemove,
}: {
  label: string;
  index: number;
  length: number;
  onMove?: (delta: number) => void;
  onRemove: () => void;
}) {
  return (
    <div className="row-buttons">
      {onMove && (
        <>
          <button
            type="button"
            className="small"
            aria-label={`${label} 위로`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="small"
            aria-label={`${label} 아래로`}
            disabled={index === length - 1}
            onClick={() => onMove(1)}
          >
            ↓
          </button>
        </>
      )}
      <button
        type="button"
        className="small danger"
        aria-label={`${label} 삭제`}
        onClick={onRemove}
      >
        삭제
      </button>
    </div>
  );
}

/* ---------- 단어 카드 ---------- */

const CARD_FIELDS: { key: keyof CardDraft; label: string; rtl?: boolean; required?: boolean }[] = [
  { key: 'wordFront', label: '한국어', required: true },
  { key: 'wordBack', label: '영어', required: true },
  { key: 'notes', label: '영어 노트' },
  { key: 'heBack', label: '히브리어', rtl: true },
  { key: 'heNotes', label: '히브리어 노트', rtl: true },
];

export function CardListEditor({
  cards,
  update,
}: {
  cards: CardDraft[];
  update: Update<SectionDraft>;
}) {
  return (
    <div className="edit-block">
      <h3>단어 ({cards.length})</h3>
      <div className="word-row word-head" aria-hidden="true">
        {CARD_FIELDS.map((field) => (
          <span key={field.key}>{field.label}</span>
        ))}
        <span />
      </div>
      {cards.map((card, index) => (
        <div key={card.key} className="word-row">
          {CARD_FIELDS.map((field) => (
            <TextField
              key={field.key}
              label={field.label}
              rtl={field.rtl}
              required={field.required}
              value={card[field.key] as string}
              onChange={(value) =>
                update((next) => {
                  (next.cards[index] as unknown as Record<string, string>)[field.key] = value;
                })
              }
            />
          ))}
          <RowButtons
            label={`${index + 1}번째 단어`}
            index={index}
            length={cards.length}
            onMove={(delta) => update((next) => move(next.cards, index, delta))}
            onRemove={() => update((next) => next.cards.splice(index, 1))}
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          update((next) =>
            next.cards.push({
              key: newKey(),
              id: null,
              wordFront: '',
              wordBack: '',
              notes: '',
              heBack: '',
              heNotes: '',
              audioUrl: '',
              locales: {},
            }),
          )
        }
      >
        + 단어 추가
      </button>
    </div>
  );
}

/* ---------- 문항 ---------- */

function newItem(kind: PracticeKind): ItemDraft {
  return {
    key: newKey(),
    questionId: null,
    prompt: '',
    options: kind === 'choose' ? ['', '', '', ''] : [],
    answers: [''],
    raw: {},
  };
}

function ItemEditor({
  item,
  kind,
  index,
  length,
  update,
  onMove,
  onRemove,
}: {
  item: ItemDraft;
  kind: PracticeKind;
  index: number;
  length: number;
  update: Update<ItemDraft>;
  onMove: (delta: number) => void;
  onRemove: () => void;
}) {
  const problem = itemProblem(item, kind);
  const blanks = countBlanks(item.prompt);
  const hasBlankAnswers = kind === 'fill' && blanks > 1;
  const isSample = kind === 'free' || kind === 'cards';

  return (
    <div className="item-card">
      <div className="item-head">
        <strong>{index + 1}</strong>
        <TextField
          label={kind === 'cards' ? '앞면' : '문제'}
          value={item.prompt}
          required
          onChange={(value) => update((next) => void (next.prompt = value))}
        />
        <RowButtons
          label={`${index + 1}번 문항`}
          index={index}
          length={length}
          onMove={onMove}
          onRemove={onRemove}
        />
      </div>

      {kind === 'choose' ? (
        <div className="option-list">
          {item.options.map((option, optionIndex) => {
            const isAnswer = option !== '' && option === item.answers[0];
            return (
              <div key={optionIndex} className={`option-row ${isAnswer ? 'answer' : ''}`}>
                <input
                  type="radio"
                  name={`answer-${item.key}`}
                  aria-label={`${optionIndex + 1}번 보기를 정답으로`}
                  checked={isAnswer}
                  onChange={() => update((next) => void (next.answers = [option]))}
                />
                <input
                  aria-label={`${optionIndex + 1}번 보기`}
                  value={option}
                  onChange={(e) =>
                    update((next) => {
                      if (isAnswer) next.answers = [e.target.value];
                      next.options[optionIndex] = e.target.value;
                    })
                  }
                />
                <button
                  type="button"
                  className="small danger"
                  aria-label={`${optionIndex + 1}번 보기 삭제`}
                  onClick={() => update((next) => next.options.splice(optionIndex, 1))}
                >
                  ×
                </button>
              </div>
            );
          })}
          <button
            type="button"
            className="small"
            onClick={() => update((next) => next.options.push(''))}
          >
            + 보기
          </button>
        </div>
      ) : (
        <div className="answer-list">
          {item.answers.map((answer, answerIndex) => (
            <div key={answerIndex} className="answer-row">
              <span>
                {kind === 'cards'
                  ? '뒷면'
                  : isSample
                    ? '예시 답안'
                    : hasBlankAnswers
                      ? `빈칸 ${answerIndex + 1}`
                      : '정답'}
              </span>
              <TextField
                label="정답"
                value={answer}
                required
                onChange={(value) => update((next) => void (next.answers[answerIndex] = value))}
              />
              {item.answers.length > 1 && (
                <button
                  type="button"
                  className="small danger"
                  aria-label={`${answerIndex + 1}번 정답 삭제`}
                  onClick={() => update((next) => next.answers.splice(answerIndex, 1))}
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {kind === 'fill' && (
            <button
              type="button"
              className="small"
              onClick={() => update((next) => next.answers.push(''))}
            >
              {hasBlankAnswers ? '+ 빈칸 정답' : '+ 허용 정답'}
            </button>
          )}
        </div>
      )}
      {problem && <p className="error-text">{problem}</p>}
    </div>
  );
}

/* ---------- 학습 자료 ---------- */

function LineEditor({
  line,
  index,
  length,
  update,
  onRemove,
}: {
  line: LineDraft;
  index: number;
  length: number;
  update: Update<LineDraft>;
  onRemove: () => void;
}) {
  return (
    <div className="line-row">
      <TextField
        label="화자"
        value={line.speaker}
        onChange={(value) => update((next) => void (next.speaker = value))}
      />
      <div>
        <TextField
          label="한국어"
          className="ko"
          value={line.ko}
          required
          onChange={(value) => update((next) => void (next.ko = value))}
        />
        <TextField
          label="영어"
          value={line.en}
          onChange={(value) => update((next) => void (next.en = value))}
        />
        <TextField
          label="히브리어"
          rtl
          value={line.he}
          onChange={(value) => update((next) => void (next.he = value))}
        />
      </div>
      <RowButtons
        label={`${index + 1}번째 문장`}
        index={index}
        length={length}
        onRemove={onRemove}
      />
    </div>
  );
}

export function MaterialEditor({
  material,
  update,
}: {
  material: MaterialDraft;
  update: Update<MaterialDraft>;
}) {
  const { table, dialogues, passage, practices, questions } = material;
  const isPassage = passage !== null;

  return (
    <>
      <div className="edit-block">
        <h3>{isPassage ? '지문' : '문법 설명'}</h3>
        <TextField
          label="제목"
          className="ko"
          value={material.title}
          onChange={(value) => update((next) => void (next.title = value))}
        />
        {isPassage ? (
          <>
            <TextField
              label="지문"
              value={passage}
              required
              onChange={(value) => update((next) => void (next.passage = value))}
            />
            <p className="field-help">
              한 줄에 한 문장씩 입력합니다. 대화는 &quot;태우: 안녕하세요.&quot;처럼 적어 주세요.
            </p>
          </>
        ) : (
          <div className="explanation-pair">
            <div>
              <label>영어</label>
              <TextField
                label="영어 설명"
                value={material.explanationEn}
                required
                onChange={(value) => update((next) => void (next.explanationEn = value))}
              />
            </div>
            <div>
              <label>히브리어</label>
              <TextField
                label="히브리어 설명"
                rtl
                value={material.explanationHe}
                required
                onChange={(value) => update((next) => void (next.explanationHe = value))}
              />
            </div>
          </div>
        )}
      </div>

      {table && (
        <div className="edit-block">
          <h3>문법 표</h3>
          <div className="table-scroll">
            <table className="content-table">
              <thead>
                <tr>
                  {table.headers.map((header, index) => (
                    <th key={index}>
                      <TextField
                        label={`${index + 1}번째 제목`}
                        value={header}
                        onChange={(value) =>
                          update((next) => void (next.table!.headers[index] = value))
                        }
                      />
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, index) => (
                  <tr key={row.key}>
                    <td>
                      <TextField
                        label="조건"
                        value={row.condition}
                        onChange={(value) =>
                          update((next) => void (next.table!.rows[index].condition = value))
                        }
                      />
                    </td>
                    <td>
                      <TextField
                        label="형태"
                        value={row.form}
                        onChange={(value) =>
                          update((next) => void (next.table!.rows[index].form = value))
                        }
                      />
                    </td>
                    {table.headers.length > 2 && (
                      <td>
                        <TextField
                          label="예시 (한 줄에 하나)"
                          value={row.examples}
                          onChange={(value) =>
                            update((next) => void (next.table!.rows[index].examples = value))
                          }
                        />
                      </td>
                    )}
                    <td className="actions-cell">
                      <RowButtons
                        label={`${index + 1}번째 행`}
                        index={index}
                        length={table.rows.length}
                        onRemove={() => update((next) => next.table!.rows.splice(index, 1))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            onClick={() =>
              update((next) =>
                next.table!.rows.push({
                  key: newKey(),
                  condition: '',
                  form: '',
                  examples: '',
                  raw: {},
                }),
              )
            }
          >
            + 행 추가
          </button>
        </div>
      )}

      {dialogues && (
        <div className="edit-block">
          <h3>예문</h3>
          {dialogues.map((dialogue, dialogueIndex) => (
            <div key={dialogue.key} className="dialogue-card">
              {dialogue.lines.map((line, lineIndex) => (
                <LineEditor
                  key={line.key}
                  line={line}
                  index={lineIndex}
                  length={dialogue.lines.length}
                  update={(change) =>
                    update((next) => change(next.dialogues![dialogueIndex].lines[lineIndex]))
                  }
                  onRemove={() =>
                    update((next) => {
                      next.dialogues![dialogueIndex].lines.splice(lineIndex, 1);
                      if (next.dialogues![dialogueIndex].lines.length === 0) {
                        next.dialogues!.splice(dialogueIndex, 1);
                      }
                    })
                  }
                />
              ))}
              <button
                type="button"
                className="small"
                onClick={() =>
                  update((next) => next.dialogues![dialogueIndex].lines.push(newLine('')))
                }
              >
                + 문장
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              update((next) =>
                next.dialogues!.push({
                  key: newKey(),
                  lines: [newLine('가'), newLine('나')],
                  raw: {},
                }),
              )
            }
          >
            + 대화 추가
          </button>
        </div>
      )}

      {practices?.map((practice, practiceIndex) => (
        <div key={practice.key} className="edit-block practice-block">
          <h3>
            연습 {practiceIndex + 1} · {PRACTICE_KIND_LABELS[practice.kind]} (
            {practice.items.length})
            <RowButtons
              label={`연습 ${practiceIndex + 1}`}
              index={practiceIndex}
              length={practices.length}
              onMove={(delta) => update((next) => move(next.practices!, practiceIndex, delta))}
              onRemove={() => {
                if (!confirm(`연습 ${practiceIndex + 1}의 문항을 모두 삭제할까요?`)) return;
                update((next) => next.practices!.splice(practiceIndex, 1));
              }}
            />
          </h3>
          <TextField
            label="보기 또는 고정 질문 (선택)"
            value={practice.fixedQuestion}
            onChange={(value) =>
              update((next) => void (next.practices![practiceIndex].fixedQuestion = value))
            }
          />
          {practice.items.map((item, itemIndex) => (
            <ItemEditor
              key={item.key}
              item={item}
              kind={practice.kind}
              index={itemIndex}
              length={practice.items.length}
              update={(change) =>
                update((next) => change(next.practices![practiceIndex].items[itemIndex]))
              }
              onMove={(delta) =>
                update((next) => move(next.practices![practiceIndex].items, itemIndex, delta))
              }
              onRemove={() =>
                update((next) => next.practices![practiceIndex].items.splice(itemIndex, 1))
              }
            />
          ))}
          <button
            type="button"
            onClick={() =>
              update((next) => next.practices![practiceIndex].items.push(newItem(practice.kind)))
            }
          >
            + 문항 추가
          </button>
        </div>
      ))}
      {practices && (
        <div className="add-practice">
          {(Object.keys(PRACTICE_KIND_LABELS) as PracticeKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() =>
                update((next) =>
                  next.practices!.push({
                    key: newKey(),
                    kind,
                    label: `Practice ${next.practices!.length + 1}`,
                    fixedQuestion: '',
                    items: [newItem(kind)],
                    raw: {},
                  }),
                )
              }
            >
              + {PRACTICE_KIND_LABELS[kind]} 연습
            </button>
          ))}
        </div>
      )}

      {questions && (
        <div className="edit-block practice-block">
          <h3>질문 ({questions.length})</h3>
          {questions.map((question, index) => (
            <ItemEditor
              key={question.key}
              item={question}
              kind={question.kind}
              index={index}
              length={questions.length}
              update={(change) => update((next) => change(next.questions![index]))}
              onMove={(delta) => update((next) => move(next.questions!, index, delta))}
              onRemove={() => update((next) => next.questions!.splice(index, 1))}
            />
          ))}
          <div className="add-practice">
            {(['choose', 'fill', 'free'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => update((next) => next.questions!.push({ ...newItem(kind), kind }))}
              >
                + {PRACTICE_KIND_LABELS[kind]} 질문
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function newLine(speaker: string): LineDraft {
  return { key: newKey(), speaker, ko: '', en: '', he: '', raw: {} };
}

/* ---------- 자료와 짝이 없는 문제 ---------- */

export function ExtraQuestionsEditor({
  questions,
  update,
}: {
  questions: ExtraQuestionDraft[];
  update: Update<SectionDraft>;
}) {
  return (
    <div className="edit-block practice-block">
      <h3>추가 문제 ({questions.length})</h3>
      <p className="field-help">
        학습 자료에는 없고 문제 목록에만 있는 문항입니다. 앱에서는 연습 뒤에 이어서 나옵니다.
      </p>
      {questions.map((question, index) => (
        <div key={question.key} className="item-card">
          <div className="item-head">
            <strong>{question.type}</strong>
            <TextField
              label="문제"
              value={question.questionText}
              required
              onChange={(value) =>
                update((next) => void (next.extraQuestions[index].questionText = value))
              }
            />
            <RowButtons
              label={`추가 문제 ${index + 1}`}
              index={index}
              length={questions.length}
              onRemove={() => update((next) => next.extraQuestions.splice(index, 1))}
            />
          </div>
          {question.options.length > 0 && (
            <TextField
              label="선택지 (한 줄에 하나)"
              value={question.options.join('\n')}
              onChange={(value) =>
                update((next) => void (next.extraQuestions[index].options = value.split('\n')))
              }
            />
          )}
          {question.answers.map((answer, answerIndex) => (
            <div key={answerIndex} className="answer-row">
              <span>정답</span>
              <TextField
                label="정답"
                value={answer}
                required
                onChange={(value) =>
                  update((next) => void (next.extraQuestions[index].answers[answerIndex] = value))
                }
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

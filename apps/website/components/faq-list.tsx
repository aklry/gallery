type Question = {
    question: string;
    answer: string;
};

type FaqListProps = {
    questions: readonly Question[];
};

export function FaqList({ questions }: FaqListProps) {
    return (
        <div className="faq-list">
            {questions.map((item) => (
                <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{item.answer}</p>
                </details>
            ))}
        </div>
    );
}

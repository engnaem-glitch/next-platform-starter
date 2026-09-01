import { AgentChat } from './chat';

export const metadata = {
    title: 'AI Agent'
};

export default function Page() {
    return (
        <div className="flex flex-col gap-6" dir="rtl">
            <section>
                <h1 className="mb-4">وكيل الذكاء الاصطناعي</h1>
                <p className="text-lg">
                    وكيل مدعوم بنموذج Claude يستخدم أدوات حقيقية أثناء الإجابة: حالة الطقس حول العالم، الوقت الحالي بأي
                    منطقة زمنية، وآلة حاسبة دقيقة. اسأله بأي لغة وستظهر خطوات عمله أولاً بأول.
                </p>
            </section>
            <AgentChat hasApiKey={!!process.env.ANTHROPIC_API_KEY} />
        </div>
    );
}

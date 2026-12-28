import {InfoPage} from '@/components/brand/InfoPage';
import {ContactDraft} from '@/components/brand/ContactDraft';
export const metadata={title:'Contact'};
export default function ContactPage(){return <InfoPage kicker="CONTACT ANITHIX" title="Let's build" accent="together" description="Have a question or idea? Prepare an email to the studio, or copy a draft and send it through your own email client."><ContactDraft/></InfoPage>}

import { LegalDocument, LegalList, TextLink, type LegalSectionDef } from "@/components/legal/LegalPage";

export const metadata = {
  title: "Privacy · huco",
  description: "What huco collects, who sees it, where it's stored and how to see, fix or delete your data.",
};

const EMAIL = <TextLink href="mailto:hello@huco.space">hello@huco.space</TextLink>;

const summary = [
  "We collect your name and email from Google, the profile you fill in, your event requests and the payment proof you give a host.",
  "People in the same events as you, and hosts of events you request, see your name, photo, pitch, bio, what you do, interests and prompt answer. A host's bio is public.",
  "Only you and huco see your birthday.",
  "Other members never see your email, phone, Instagram or LinkedIn; only the host of an event you request sees your Instagram or LinkedIn.",
  "huco never takes your money. You pay hosts directly by UPI.",
  "We don't sell your data, show you ads or use your data to train AI.",
  <>Email {EMAIL} to see, fix or delete your data.</>,
];

const sections: LegalSectionDef[] = [
  {
    id: "who-we-are",
    heading: "Who runs huco",
    body: (
      <>
        <p>
          huco helps small groups of people in Gurugram meet in person, again and again. Hosts run the events; you show up and keep
          the people you meet.
        </p>
        <p>
          huco is currently run by Aniket Chaudhary, an individual based in Gurugram, Haryana, India. huco is not yet incorporated; when
          it is, we&apos;ll update these pages and email you.
        </p>
        <p>
          In this notice, &ldquo;huco&rdquo;, &ldquo;we&rdquo; and &ldquo;us&rdquo; mean Aniket Chaudhary, who runs huco. Under
          India&apos;s Digital Personal Data Protection Act, 2023 and the rules made under it, we decide why and how your personal data
          is used. Questions about this notice: {EMAIL}.
        </p>
      </>
    ),
  },
  {
    id: "what-we-collect",
    heading: "What we collect",
    body: (
      <LegalList>
        <li>From Google sign-in: your name, email address and profile photo.</li>
        <li>Technical data: our sign-in and hosting providers record your IP address and browser type, to keep accounts secure and the service running.</li>
        <li>
          Your profile: the name and photo you choose, your one-line pitch, your birthday, what you&apos;re into (from our list), and your
          confirmation that you are 18 or over. If you add them: what you do, a short bio, your answer to a prompt, and a &ldquo;Find me on
          weekends&rdquo; line.
        </li>
        <li>Your choice about being shown in People, a part of huco that opens soon.</li>
        <li>Your Instagram handle and LinkedIn profile link, if you add them. At least one is needed to request a paid event.</li>
        <li>Event requests, and your answers to a host&apos;s question.</li>
        <li>For paid events: the 12-digit UPI reference or the payment screenshot you give as proof.</li>
        <li>Attendance: which events you were approved for and turned up to (the event&apos;s host marks who came), which make up your show-ups and streaks.</li>
        <li>Records of what you do in the app, such as &ldquo;sent a request&rdquo; or which interests you picked, kept in our own database to improve huco.</li>
        <li>The emails we send you, and whether they were delivered.</li>
      </LegalList>
    ),
  },
  {
    id: "google-user-data",
    heading: "Google user data",
    body: (
      <>
        <p>
          When you sign in with Google, we receive only your name, email address and profile photo. We use them only to create and run
          your huco account: your email to sign you in and send you emails about your events, and your first name to fill in your
          profile, which you can change. We don&apos;t show your Google photo to anyone; members see the photo you choose for huco.
        </p>
        <p>
          We never sell this data, never use it for advertising, never use it to train AI models, and never share it except with the
          service providers listed below, to run huco.
        </p>
        <p>
          huco&apos;s use and transfer of information received from Google APIs follows the{" "}
          <TextLink href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</TextLink>,
          including the Limited Use requirements.
        </p>
      </>
    ),
  },
  {
    id: "phone-numbers",
    heading: "Phone numbers",
    body: (
      <p>
        huco doesn&apos;t ask for your phone number today. If it does later, giving it will be optional, only you and huco will see it,
        and we&apos;ll use it only to reach you about an event you&apos;re in.
      </p>
    ),
  },
  {
    id: "why-we-use-it",
    heading: "Why we use it",
    body: (
      <>
        <p>
          We use your data to sign you in, run events and requests, give hosts proof of payment, send you emails about your events, keep
          people safe, and improve huco.
        </p>
        <p>
          We use your birthday to check that you&apos;re 18 or over and to work out your age. What you do, your interests, bio and prompt
          answer give the people you meet something to talk about.
        </p>
        <p>
          We rely on your consent, which you give when you sign in and when you join an event. You can withdraw it at any time by asking
          us to delete your account; withdrawing doesn&apos;t affect what happened before.
        </p>
      </>
    ),
  },
  {
    id: "who-sees-what",
    heading: "Who sees what",
    body: (
      <LegalList>
        <li>
          People going to the same events as you see your name, photo, pitch, bio, what you do, interests, prompt answer, weekends
          line, your show-ups, streaks and Regular badge, and that you&apos;re going.
        </li>
        <li>The hosts of an event you request see the same profile.</li>
        <li>If you host, your bio is public: anyone can read it on your host profile, signed in or not.</li>
        <li>Only you and huco see your birthday, and whether you&apos;ve chosen to be shown in People.</li>
        <li>A host sees your request, your answers and your payment proof for their own events.</li>
        <li>
          Your Instagram and LinkedIn are seen only by you, huco, and the host of an event you&apos;ve requested, so they can decide on
          your request. Other members never see them.
        </li>
        <li>A host may choose to show their own Instagram on their public host profile.</li>
        <li>The venue address is shown only to people the host has let in.</li>
        <li>We never show your email address, phone number or social handles to other members.</li>
      </LegalList>
    ),
  },
  {
    id: "payments",
    heading: "Payments",
    body: (
      <LegalList>
        <li>huco does not take, hold or process money.</li>
        <li>You pay the host directly by UPI, in your own UPI app.</li>
        <li>The reference or screenshot you give is shown to that host only, so they can check their UPI app.</li>
        <li>Refunds are made by the host.</li>
      </LegalList>
    ),
  },
  {
    id: "photos-at-events",
    heading: "Photos at events",
    body: (
      <p>
        Hosts may take photos at events only with the consent of the people in them. You can ask not to be photographed, and you can ask
        us at {EMAIL} to remove any photo of you from huco.
      </p>
    ),
  },
  {
    id: "cookies",
    heading: "Cookies",
    body: (
      <p>
        We use only essential cookies that keep you signed in. Usage records are kept in our own database. There are no advertising
        cookies and no third-party tracking.
      </p>
    ),
  },
  {
    id: "where-stored",
    heading: "Where your data is stored",
    body: (
      <LegalList>
        <li>Supabase: our database and files (photos and payment proofs), stored in India, in Mumbai.</li>
        <li>Vercel: hosts the app. Its servers run in Mumbai, and pages are delivered through Vercel&apos;s global network.</li>
        <li>Google: sign-in, and our email through Google Workspace, which may process data outside India.</li>
      </LegalList>
    ),
  },
  {
    id: "service-providers",
    heading: "Service providers",
    body: (
      <>
        <p>We share data only with the providers above, and only so they can run huco for us. We do not sell your data to anyone.</p>
        <p>We may disclose data when Indian law requires it, for example to a court or a government agency with a lawful request.</p>
      </>
    ),
  },
  {
    id: "security",
    heading: "Security",
    body: (
      <LegalList>
        <li>Everything travels encrypted (HTTPS).</li>
        <li>Access rules in the database decide who can read each row, so members see only what this notice says they can.</li>
        <li>Payment proofs are private files that only you and that event&apos;s host can open, through short-lived links.</li>
        <li>Access to the database and its admin tools is limited to the founder.</li>
      </LegalList>
    ),
  },
  {
    id: "retention",
    heading: "How long we keep it",
    body: (
      <LegalList>
        <li>Your account data: while your account is open.</li>
        <li>After you ask us to delete your account: deleted within 30 days, and gone from backups within a further 30 days.</li>
        <li>Payment proofs: at most 12 months after the event.</li>
        <li>Emails we sent you, and our records of them: 12 months.</li>
        <li>Records of what you do in the app: while your account is open. When it&apos;s deleted, they&apos;re unlinked from your account and can&apos;t be traced back to you.</li>
        <li>Technical data: kept by our providers for a short time; sign-in sessions last until you sign out or they expire.</li>
        <li>If we remove content or an account for breaking our terms, we may keep the related records for 180 days, as Indian law requires.</li>
      </LegalList>
    ),
  },
  {
    id: "your-rights",
    heading: "Your rights",
    body: (
      <>
        <p>Under the Digital Personal Data Protection Act, 2023 you can:</p>
        <LegalList>
          <li>get a summary of the personal data we hold about you and what we do with it;</li>
          <li>have it corrected, completed or updated;</li>
          <li>have it erased;</li>
          <li>withdraw your consent;</li>
          <li>nominate someone to use these rights for you if you die or can&apos;t act;</li>
          <li>complain to our Grievance Officer, and then to the Data Protection Board of India.</li>
        </LegalList>
      </>
    ),
  },
  {
    id: "access-or-delete",
    heading: "Access or delete your data",
    body: (
      <p>
        Email {EMAIL} from the email address on your huco account and say what you&apos;d like: a copy, a correction or deletion. We
        confirm by reply, and act within the times in this notice.
      </p>
    ),
  },
  {
    id: "if-something-goes-wrong",
    heading: "If something goes wrong",
    body: <p>If a data breach affects your personal data, we&apos;ll tell you and the Data Protection Board of India, as the law requires.</p>,
  },
  {
    id: "under-18",
    heading: "Under-18s",
    body: <p>huco is only for people aged 18 and over. If we learn that someone under 18 has an account, we delete it.</p>,
  },
  {
    id: "grievance-officer",
    heading: "Grievance Officer",
    body: (
      <>
        <LegalList>
          <li>Name: Aniket Chaudhary</li>
          <li>Email: {EMAIL}</li>
          <li>Location: Gurugram, Haryana, India</li>
        </LegalList>
        <p>We acknowledge complaints within 24 hours and resolve them within 15 days.</p>
        <p>If you&apos;re not satisfied with our answer, you can complain to the Data Protection Board of India.</p>
      </>
    ),
  },
  {
    id: "changes",
    heading: "Changes to this notice",
    body: <p>We&apos;ll email members before a material change takes effect, and show the new date at the top of this page.</p>,
  },
];

export default function PrivacyPage() {
  return <LegalDocument title="Privacy" updated="29 December 2026" summary={summary} sections={sections} />;
}

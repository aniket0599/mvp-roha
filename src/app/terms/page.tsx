import { LegalDocument, LegalList, TextLink, type LegalSectionDef } from "@/components/legal/LegalPage";

export const metadata = {
  title: "Terms · huco",
  description: "The rules for using huco: hosts, members, payments, photos, safety and what happens if something goes wrong.",
};

const EMAIL = <TextLink href="mailto:hello@huco.space">hello@huco.space</TextLink>;

const summary = [
  "You must be 18 or over and use your real name.",
  "huco provides the tool. Hosts organise and run their events.",
  "You pay hosts directly by UPI. Refunds are between you and the host.",
  "Be kind, ask before taking photos, and look after your own safety.",
  "Break these rules and we can remove you. If something goes wrong, talk to us first.",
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
          huco is currently run by Aniket Chaudhary, an individual based in Gurugram, Haryana, India. huco is not yet incorporated;
          when it is, we&apos;ll update these pages and email you.
        </p>
        <p>
          These terms are an agreement between you and Aniket Chaudhary, who runs huco (&ldquo;huco&rdquo;, &ldquo;we&rdquo;,
          &ldquo;us&rdquo;).
        </p>
        <p>Contact: {EMAIL}. By using huco, you agree to these terms and to our <TextLink href="/privacy">Privacy notice</TextLink>.</p>
      </>
    ),
  },
  {
    id: "what-huco-does",
    heading: "What huco does",
    body: (
      <>
        <p>
          huco provides the tool: event pages, requests, payment proof, guest lists and emails. The host organises and runs the event,
          and is responsible for the venue, the plan, safety and anything they promise.
        </p>
        <p>huco is not the organiser of any event, and is not a party to payments between members and hosts.</p>
      </>
    ),
  },
  {
    id: "who-can-use",
    heading: "Who can use huco",
    body: (
      <LegalList>
        <li>You must be 18 or over.</li>
        <li>Use your real name and your own photo, and keep one account.</li>
        <li>You&apos;re responsible for what happens on your account.</li>
      </LegalList>
    ),
  },
  {
    id: "meeting-in-person",
    heading: "Meeting in person",
    body: (
      <LegalList>
        <li>You take part in events at your own risk.</li>
        <li>We don&apos;t verify members&apos; identities or run background checks.</li>
        <li>You&apos;re responsible for your own safety, your belongings, how much you drink and any physical activity you do.</li>
        <li>Meet in public venues.</li>
        <li>Report anything unsafe to the host and to {EMAIL}.</li>
      </LegalList>
    ),
  },
  {
    id: "payments-and-refunds",
    heading: "Payments and refunds",
    body: (
      <LegalList>
        <li>You pay the host directly by UPI. huco never receives or holds the money.</li>
        <li>The UPI reference or screenshot you give must be real and yours. Fake or reused references lead to removal.</li>
        <li>Only the host&apos;s approval gets you in.</li>
        <li>If a host cancels an event, or declines a paid request, the host must refund you in full within 7 days.</li>
        <li>Disputes about payments are between you and the host. huco may help mediate, but isn&apos;t liable for them.</li>
      </LegalList>
    ),
  },
  {
    id: "if-you-host",
    heading: "If you host",
    body: (
      <LegalList>
        <li>Describe your event accurately, and run it as described.</li>
        <li>Use a UPI ID that belongs to you and can receive money.</li>
        <li>Check your UPI app before you approve a paid request.</li>
        <li>Refund in full, within 7 days, anyone you decline after they paid, and everyone if you cancel.</li>
        <li>If someone makes your event unsafe or breaks these terms, tell us at {EMAIL} and we can remove them.</li>
      </LegalList>
    ),
  },
  {
    id: "photos-and-recording",
    heading: "Photos and recording",
    body: (
      <LegalList>
        <li>Don&apos;t photograph or record people who haven&apos;t agreed to it.</li>
        <li>Respect anyone who asks not to be photographed.</li>
        <li>Anyone can ask us to remove a photo of them from huco.</li>
      </LegalList>
    ),
  },
  {
    id: "not-allowed",
    heading: "Not allowed",
    body: (
      <>
        <p>On huco and at huco events, don&apos;t:</p>
        <LegalList>
          <li>harass, threaten, bully or abuse anyone, or insult anyone because of their gender;</li>
          <li>record people without their consent, or share anything that invades someone&apos;s bodily privacy;</li>
          <li>share anything obscene, pornographic or paedophilic, or anything harmful to children;</li>
          <li>share anything hateful or racially or ethnically objectionable;</li>
          <li>spam, or sell or solicit anything to members;</li>
          <li>collect other members&apos; contact details;</li>
          <li>use a fake identity, or pretend to be someone else;</li>
          <li>share content that isn&apos;t yours to share, that infringes someone&apos;s rights, or that is false or misleading;</li>
          <li>promote money laundering or gambling;</li>
          <li>
            share anything that threatens the unity, integrity, defence, security or sovereignty of India, its relations with other
            countries, or public order, or that incites any offence;
          </li>
          <li>upload viruses or other harmful code, or try to break or misuse huco;</li>
          <li>break any law.</li>
        </LegalList>
        <p>
          If an image of you that is intimate, or shows you in a sexual act, or is a morphed or faked image of you, is shared on huco,
          tell us at {EMAIL}. We remove it within 24 hours of your complaint.
        </p>
      </>
    ),
  },
  {
    id: "your-content-and-our-brand",
    heading: "Your content and the huco brand",
    body: (
      <>
        <p>
          You keep the rights to photos and other content you upload. You let huco show that content in the app, for the purpose of
          running events: a free, non-exclusive licence to store, show and resize it in huco, which ends when you delete it or your
          account (backups cycle out as the Privacy notice says).
        </p>
        <p>The huco name, logo and app belong to us. Don&apos;t use them in a way that suggests we endorse you.</p>
      </>
    ),
  },
  {
    id: "suspension-and-leaving",
    heading: "Suspension and leaving",
    body: (
      <>
        <p>
          We can remove content, and suspend or remove accounts, that break these terms. Where it&apos;s safe to, we&apos;ll tell you
          why.
        </p>
        <p>You can delete your account at any time by emailing {EMAIL} from your account email.</p>
      </>
    ),
  },
  {
    id: "liability",
    heading: "The service and liability",
    body: (
      <>
        <p>huco is a pilot, provided &ldquo;as is&rdquo;. It may change, pause or stop.</p>
        <p>
          To the extent the law allows, huco&apos;s total liability to you is limited to ₹1,000. Nothing in these terms limits liability
          that can&apos;t be limited by law.
        </p>
      </>
    ),
  },
  {
    id: "talk-to-us-first",
    heading: "Talk to us first",
    body: <p>If something goes wrong, email {EMAIL} before starting any formal dispute. Most things can be fixed quickly.</p>,
  },
  {
    id: "grievance-officer",
    heading: "Grievance Officer",
    body: (
      <>
        <p>For complaints about content, conduct, your account or your data, write to our Grievance Officer:</p>
        <LegalList>
          <li>Name: Aniket Chaudhary</li>
          <li>Email: {EMAIL}</li>
          <li>Location: Gurugram, Haryana, India</li>
        </LegalList>
        <p>We acknowledge complaints within 24 hours and resolve them within 15 days.</p>
        <p>For complaints about your personal data, you can also go to the Data Protection Board of India.</p>
      </>
    ),
  },
  {
    id: "changes",
    heading: "Changes to these terms",
    body: <p>We&apos;ll email members before a material change takes effect, and show the new date at the top of this page.</p>,
  },
  {
    id: "law-and-courts",
    heading: "Law and courts",
    body: (
      <LegalList>
        <li>These terms are governed by the laws of India.</li>
        <li>Courts in Gurugram, Haryana have jurisdiction.</li>
        <li>If any part of these terms can&apos;t be enforced, the rest still applies.</li>
      </LegalList>
    ),
  },
];

export default function TermsPage() {
  return <LegalDocument title="Terms" updated="5 December 2026" summary={summary} sections={sections} />;
}

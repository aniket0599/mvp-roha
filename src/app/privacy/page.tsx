import { LegalList, LegalPage, LegalPlaceholder, LegalSection } from "@/components/legal/LegalPage";

export const metadata = { title: "Privacy · huco" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy">
      <p className="text-moon-muted">Last updated: 5 December 2026</p>

      <LegalSection heading="Who we are">
        <p>
          huco helps small, recurring communities meet in person. Hosts run their own events on huco. huco decides how your
          personal data is used, under India’s Digital Personal Data Protection Act, 2023 (the DPDP Act).
        </p>
        <p>
          Contact: <a className="font-semibold text-moon underline underline-offset-4" href="mailto:hello@huco.space">hello@huco.space</a>
        </p>
        <p>
          <LegalPlaceholder>[Legal entity name and address to be added]</LegalPlaceholder>
        </p>
      </LegalSection>

      <LegalSection heading="What we collect">
        <LegalList>
          <li>When you sign in with Google: your name, email address and Google profile photo.</li>
          <li>The profile you fill in: your name, a photo, one interesting thing, and confirmation that you are 18 or over.</li>
          <li>Event requests, and your answers to a host’s questions.</li>
          <li>For paid events: the UPI reference number or the payment screenshot you give as proof.</li>
          <li>Attendance and show-ups.</li>
          <li>Records of actions in the app, such as “sent a request”, used to improve huco.</li>
          <li>Emails we send you.</li>
        </LegalList>
      </LegalSection>

      <LegalSection heading="Why we collect it">
        <p>We use your data to run sign-in, events and joining, to give hosts proof of payment, to send emails, to keep people safe, and to improve huco.</p>
        <p>We use it with your consent, which you give when you sign in and join events. You can withdraw consent at any time, though some features may stop working without it.</p>
      </LegalSection>

      <LegalSection heading="Who sees what">
        <LegalList>
          <li>Other members see your name, photo, one interesting thing, your standing (show-ups, streaks, Regular badge), and that you are going to an event.</li>
          <li>Hosts see your request, your answers and the payment proof for their events.</li>
          <li>We never show your email, phone number or social handles to other members.</li>
          <li>The venue address is shown only to people who are in.</li>
        </LegalList>
      </LegalSection>

      <LegalSection heading="Payments">
        <LegalList>
          <li>huco does not take or hold money.</li>
          <li>You pay the host directly by UPI.</li>
          <li>Refunds are handled by the host.</li>
        </LegalList>
      </LegalSection>

      <LegalSection heading="Service providers">
        <p>We share data with these providers, only to run huco:</p>
        <LegalList>
          <li>Supabase: database and storage, India region.</li>
          <li>Vercel: hosting.</li>
          <li>Google: sign-in and Google Workspace email.</li>
        </LegalList>
        <p>We do not sell your data.</p>
      </LegalSection>

      <LegalSection heading="How long we keep it">
        <LegalList>
          <li>While your account is open.</li>
          <li>Payment proofs are kept until the event is over and settled, then for at most 12 months.</li>
          <li>You can ask for deletion at any time.</li>
        </LegalList>
      </LegalSection>

      <LegalSection heading="Your rights under the DPDP Act">
        <LegalList>
          <li>Ask for a summary of your data.</li>
          <li>Ask us to correct it.</li>
          <li>Ask us to erase it.</li>
          <li>Withdraw your consent.</li>
          <li>Nominate someone to act for you.</li>
          <li>Raise a grievance: write to hello@huco.space. We reply within 30 days.</li>
          <li>Complain to the Data Protection Board of India.</li>
        </LegalList>
      </LegalSection>

      <LegalSection heading="Age">
        <p>huco is for people 18 and over.</p>
      </LegalSection>

      <LegalSection heading="Changes">
        <p>If we change this notice, we will show the changes here, with a new date.</p>
      </LegalSection>
    </LegalPage>
  );
}

import { LegalList, LegalPage, LegalPlaceholder, LegalSection } from "@/components/legal/LegalPage";

export const metadata = { title: "Terms · huco" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms">
      <p className="text-moon-muted">Last updated: 5 December 2026</p>

      <LegalSection heading="Who we are">
        <p>
          These terms are between you and huco. Contact: <a className="font-semibold text-moon underline underline-offset-4" href="mailto:hello@huco.space">hello@huco.space</a>
        </p>
        <p>
          <LegalPlaceholder>[Legal entity name and address to be added]</LegalPlaceholder>
        </p>
      </LegalSection>

      <LegalSection heading="Using huco">
        <LegalList>
          <li>You must be 18 or over.</li>
          <li>Use your real name.</li>
          <li>huco is a platform. Hosts run their own events and are responsible for them, including the venue, safety and what was promised.</li>
        </LegalList>
      </LegalSection>

      <LegalSection heading="Paid events">
        <LegalList>
          <li>You pay the host directly by UPI.</li>
          <li>The UPI reference or screenshot you give must be genuine.</li>
          <li>Only the host’s approval gets you in.</li>
          <li>Refunds are between you and the host. A host who declines a paid request should refund you first.</li>
          <li>huco is not a party to the payment.</li>
        </LegalList>
      </LegalSection>

      <LegalSection heading="Hosts">
        <LegalList>
          <li>Give accurate event details.</li>
          <li>Use your own UPI ID.</li>
          <li>Check payments before you approve anyone.</li>
          <li>Refund guests you decline.</li>
        </LegalList>
      </LegalSection>

      <LegalSection heading="Behaviour">
        <LegalList>
          <li>Be respectful.</li>
          <li>No harassment and no spam.</li>
          <li>Do not collect other members’ contact details.</li>
          <li>We can remove content or accounts that break these rules. Hosts can remove members from their events.</li>
        </LegalList>
      </LegalSection>

      <LegalSection heading="Content you upload">
        <p>
          You keep the rights to photos and other content you upload. You let huco show that content in the app, for the purpose
          of running events.
        </p>
      </LegalSection>

      <LegalSection heading="The service">
        <p>
          huco is a pilot and is provided as it is. To the extent the law allows, huco’s liability is limited.
        </p>
      </LegalSection>

      <LegalSection heading="Governing law">
        <p>These terms are governed by the laws of India. The courts in Gurugram, Haryana have jurisdiction.</p>
      </LegalSection>

      <LegalSection heading="Contact">
        <p>
          <a className="font-semibold text-moon underline underline-offset-4" href="mailto:hello@huco.space">hello@huco.space</a>
        </p>
      </LegalSection>
    </LegalPage>
  );
}

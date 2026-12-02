# Privacy policy

**Draft of 6 November 2026, updated on 2 December 2026 (controller, checks of the anonymised CV) — to be reviewed by data protection counsel for each country opened (GDPR, UK GDPR, Swiss FADP, PIPEDA and Quebec Law 25, Algerian Law 18-07, US state laws). This text has not been legally validated. Text in square brackets must be completed or validated.**

## 1. Who processes your data?

The controller is **Tamurt Services LLC**, a limited liability company formed in the State of New Mexico, United States [TO CONFIRM: filing number and date with the New Mexico Secretary of State]; federal tax identification number (EIN) pending assignment by the IRS; [TO COMPLETE: postal address]. Contact for any question about your data: [TO COMPLETE: dedicated e-mail address].

[TO VALIDATE: appointment of a representative in the European Union (Article 27 GDPR), in the United Kingdom and in Switzerland, and of a data protection officer; contact details to be given here.]

For the applications they receive, **recruiting companies** are responsible for their own processing (selection, interviews, hiring).

## 2. Data processed

| Category | Data | Data subjects |
|---|---|---|
| Account | e-mail, first name, last name, language, notification preferences, sign-up and login dates; password stored in hashed form by the authentication service | all users |
| Candidate profile | headline, summary, skills, languages, years of experience, experience, education, city and country, mobility, contract and remote-work preferences, telephone (optional) | candidates |
| CV | PDF or DOCX files, file name, size, SHA-256 fingerprint, version history | candidates |
| Applications | application alias, copy of the professional profile transmitted (free text masked), anonymised version of the CV approved by the candidate and information on its checks (version of the checks applied, date, number of items flagged as possible names that the candidate confirmed — never their content); kept separately: identity (first name, last name, e-mail, phone, city) and original CV version; history of statuses and of requests to lift anonymity, version of the notice accepted before transmission | candidates, recruiters |
| Search | saved offers, alerts (search criteria) | candidates |
| Company and recruiter | position, business telephone, legal representative status; legal name, official identifiers, head office address, website, industry, logo | recruiters |
| Verification | results of the registries consulted, documents uploaded, decision and reason | recruiters |
| Billing | Stripe customer identifier and subscriptions, invoices, amounts and statuses of payments and refunds (no card data) | recruiters |
| Reports and requests | content of the report, optional e-mail of the reporter; rights requests | any user or visitor |
| Security and traceability | log of accesses to CVs and documents, log of administration actions, anti-abuse counters based on a fingerprint of the IP address (the raw IP address is not stored), technical log of e-mails sent | all users |

No photo is requested. Please do not include sensitive data (health, origin, opinions, religion, sexual orientation, national identification number) in your profile or CV.

## 3. Purposes and legal bases

| Purpose | Legal basis [TO VALIDATE] |
|---|---|
| Create and manage your account, provide the service | performance of the contract (Terms of use) |
| Produce the anonymised version of your CV and check it before it is ever shown to recruiters (automatic detection of names, contact details and other personal data) | performance of the contract; legitimate interest (reducing bias at preselection, protecting your identity) |
| Transmit your application to the company of the offer you chose | performance of the contract and pre-contractual steps taken at your request; notice accepted before the first transmission |
| Send you job alerts | your request (creating the alert), which you may withdraw at any time |
| Verify companies, moderate offers, handle reports | legitimate interest (protecting candidates, preventing fraud and discrimination) and legal obligations applicable to platforms |
| Invoice recruiters, keep accounts | performance of the contract, legal obligations |
| Secure the service, log data accesses | legitimate interest, security obligation |
| Produce aggregated statistics (including for Tamurt HQ) | legitimate interest; only aggregated data, without personal data, is transmitted |
| Answer your rights requests | legal obligation |

Your account data, your CV and your applications are **never sold** nor used for advertising. Public pages may show Google ads, with advertising cookies set only with your consent (see the cookie policy). [TO VALIDATE]

## 4. Who receives your data?

- **The companies you apply to**, and only them, receive your application, in two stages. First **anonymously**: your professional profile and the anonymised version of your CV that you approved, under an alias specific to each application. Then, **only if you accept** the recruiter's request: your first name, last name, e-mail, phone, city and original CV. Declining does not reject your application, and you can withdraw this access later (Tamurt Jobs cannot erase what the company has already recorded on its side). Automatic masking of personal data cannot guarantee absolute anonymity: this is why you read and approve the version transmitted. No company can browse all profiles or CVs.
- **Authorised Tamurt Jobs staff**, according to their role (verification, moderation, support, finance, privacy). Accesses to CVs and documents are logged.
- **Our technical processors**: Supabase (database, authentication, file storage) [TO COMPLETE: hosting region], Iglao (application hosting, in France), Stripe (payment; Stripe also acts as a controller for its own obligations), Resend (transactional e-mails) [TO VALIDATE: sending region and transfer safeguards], Cloudflare (Turnstile anti-bot check, if enabled), Google (AdSense advertising on public pages; for personalised advertising, Google acts as an independent controller [TO VALIDATE]), Sentry (Functional Software Inc., technical error monitoring, configured to send no identity, cookies or form content [TO VALIDATE: data region]).
- **The public registries** consulted to verify companies (for example: Recherche d'entreprises API in France, Companies House in the United Kingdom, the European Commission's VIES, Zefix in Switzerland, OpenCorporates): only the company's identifiers and name are sent to them.
- **Tamurt HQ** only receives **aggregated indicators** (number of offers, applications, revenue per currency, etc.), never CVs or personal data.
- **Authorities**, where required by law.

## 5. International transfers

Tamurt Services LLC is established in the United States and several providers are located there. [TO VALIDATE for each flow: adequacy decision (for example the EU–US Data Privacy Framework, subject to each recipient's certification), standard contractual clauses, UK addendum, Swiss requirements, the assessment required in Quebec before communicating data outside Quebec, prior authorisation of the Algerian authority for transfers from Algeria.]

## 6. Retention periods

| Data | Period |
|---|---|
| Account and profile | until the account is deleted [TO VALIDATE: deletion of inactive accounts, not implemented at this stage] |
| CVs | until deleted by the candidate or until the account is deleted; replaced or deleted versions are erased automatically once no ongoing application uses them |
| Anonymised version of the CV and information on its checks | same period as the corresponding CV version; erased with it |
| Applications | anonymised 24 months after the offer is closed, and at the latest 36 months after they were sent (the identity kept separately is then erased); withdrawn or deleted: the company loses access immediately; unanswered requests to lift anonymity: expire after 14 days |
| Verification documents | deleted 90 days after upload |
| Verification reports | deleted 365 days after creation |
| Billing | period required by accounting and tax obligations [TO VALIDATE per country, for example 10 years in France] |
| Technical log of e-mails | 90 days after sending |
| Read notifications | 180 days |
| Content of payment events received from Stripe | 90 days |
| Anti-abuse counters | 2 days |
| Audit and access logs, reports, rights requests | [TO DEFINE — no automatic deletion is implemented at this stage] |

## 7. Your rights

You have the rights of access, rectification, erasure, restriction, objection and portability, as well as the right to withdraw your consent where processing depends on it. [TO VALIDATE: country-specific rights, for example post-mortem instructions in France, rights of residents of certain US states.]

From your account you can directly:

- **export** all your data in JSON format, including the log of downloads of your CV by recruiters;
- **correct** your profile and **delete** your CVs;
- **delete your account**: profile, CVs and alerts are deleted, your applications are withdrawn and anonymised;
- **submit a request** (rectification, objection, restriction…): we answer within one month.

You may lodge a complaint with the competent supervisory authority, in particular: CNIL (France), Data Protection Authority (Belgium), CNPD (Luxembourg), AEPD (Spain), ICO (United Kingdom), FDPIC (Switzerland), Office of the Privacy Commissioner of Canada and Commission d'accès à l'information du Québec, ANPDP (Algeria). [TO VALIDATE: list and contact details.]

## 8. Security

Data is transmitted encrypted (HTTPS). CVs and documents are stored in private storage areas, only accessible through temporary links (60 seconds) issued after an authorisation check. Access to data is restricted by database-level rules, administration roles are separate, and sensitive actions are logged. Uploaded files are checked (actual type, active content, encryption). CVs are never sent as e-mail attachments.

## 9. Automated decisions

No decision producing legal effects or similarly significantly affecting you is made automatically: the Platform computes no score on candidates and rejects no application. Automated checks of offers only flag wording to a human moderator. The automatic masking of the anonymised version of your CV is not a decision about you: it masks text that you read, correct and approve; a flagged item can be corrected by you or confirmed as not being a name. The job title of your profile may be shown to recruiters in a neutral form during the anonymous phase (for example "Web development"), without changing your profile. The ranking of offers is explained on the [How ranking works](/en/how-ranking-works) page.

## 10. Cookies

See the [cookie policy](/en/legal/cookies).

## 11. Changes

This policy may change. The version date appears at the top of the document; registered users are informed of any significant change.

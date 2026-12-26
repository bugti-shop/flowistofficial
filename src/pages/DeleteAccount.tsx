import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePageMeta } from '@/hooks/usePageMeta';

const DeleteAccount = () => {
  useTranslation();
  const navigate = useNavigate();

  usePageMeta({
    title: 'Delete Your Account | Flowist',
    description: 'Learn how to permanently delete your Flowist account and data, or request deletion by email.',
    path: '/delete-account',
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 bg-background/95 backdrop-blur px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1 rounded-lg hover:bg-accent" aria-label={i18n.t("auto.goBack_e8471", "Go back")}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-semibold">{i18n.t("auto.deleteYourAccount_f672d", "Delete Your Account")}</h1>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-8 pb-24">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">{i18n.t("auto.deleteYourFlowistAccount_db7a9", "Delete your Flowist account")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {i18n.t("auto.youCanDeleteYourFlowist_7cd5e", "You can delete your Flowist account at any time, directly from the app — no email or waiting period required. Deletion is permanent and cannot be undone.")}
          </p>
        </div>

        <section className="space-y-3">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-destructive" /> {i18n.t("auto.howToDeleteYourAccount_0236f", "How to delete your account in the app")}
          </h3>
          <ol className="list-decimal list-inside text-muted-foreground space-y-2 leading-relaxed ml-1">
            <li>{i18n.t("auto.openTheFlowistAppAnd_b48ff", "Open the Flowist app and sign in with the account you want to delete.")}</li>
            <li>{i18n.t("auto.goTo_8a68d", "Go to")} <strong className="text-foreground">{i18n.t("auto.settings_c7f73", "Settings")}</strong>.</li>
            <li>{i18n.t("auto.scrollToTheAccountSection_9c28e", "Scroll to the Account section and tap")} <strong className="text-foreground">{i18n.t("auto.deleteAccount_ee1b9", "Delete Account")}</strong>.</li>
            <li>{i18n.t("auto.type_3deb7", "Type")} <strong className="text-foreground">{i18n.t("auto.delete_d6f56", "DELETE")}</strong> {i18n.t("auto.toConfirm_9c9cb", "to confirm.")}</li>
          </ol>
          <p className="text-muted-foreground leading-relaxed">
            {i18n.t("auto.yourAccountIsRemovedImmediately_30bc2", "Your account is removed immediately, along with all cloud data linked to it.")}
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Mail className="h-5 w-5" /> {i18n.t("auto.requestDeletionByEmail_9705e", "Request deletion by email")}
          </h3>
          <p className="text-muted-foreground leading-relaxed">
            {i18n.t("auto.ifYouCannotAccessThe_5280b", "If you cannot access the app, email us at")}{' '}
            <a
              href="mailto:bugtishop@gmail.com?subject=Flowist%20Account%20Deletion%20Request"
              className="text-primary underline underline-offset-4"
            >
              bugtishop@gmail.com
            </a>{' '}
            {i18n.t("auto.withTheSubject_45095", "with the subject")} <em>{i18n.t("auto.flowistAccountDeletionRequest_fc20d", "\"Flowist Account Deletion Request\"")}</em>{i18n.t("auto.sendItFromTheEmail_30514", ". Send it from the email address linked to your Flowist account so we can verify you. We process deletion requests within 7 days.")}
          </p>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-semibold">{i18n.t("auto.whatIsDeleted_7236d", "What is deleted")}</h3>
          <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-2">
            <li>{i18n.t("auto.yourFlowistAccountAndSign_86782", "Your Flowist account and sign-in credentials.")}</li>
            <li>{i18n.t("auto.yourCloudSyncedNotesTasks_56871", "Your cloud-synced notes, tasks, habits, countdowns, and reminders.")}</li>
            <li>{i18n.t("auto.yourPreferencesEntitlementRecordsAnd_2b208", "Your preferences, entitlement records, and usage counters.")}</li>
            <li>{i18n.t("auto.dataStoredOnlyOnYour_77984", "Data stored only on your device is removed when you uninstall the app.")}</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" /> {i18n.t("auto.whatMayBeKept_f8ecc", "What may be kept")}
          </h3>
          <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-2">
            <li>
              {i18n.t("auto.paymentRecordsHeldByGoogle_da83f", "Payment records held by Google Play, the App Store, or our payment processors, as required by law — we never store your payment details.")}
            </li>
            <li>{i18n.t("auto.anonymousAggregatedStatisticsThatCannot_3dd81", "Anonymous, aggregated statistics that cannot identify you.")}</li>
          </ul>
        </section>

        <p className="text-sm text-muted-foreground">
          {i18n.t("auto.questionsVisitOur_ca0c7", "Questions? Visit our")}{' '}
          <a href="/privacy-policy" className="text-primary underline underline-offset-4">{i18n.t("auto.privacyPolicy_9db10", "Privacy Policy")}</a>{' '}
          {i18n.t("auto.orContactUsAt_5e96b", "or contact us at")}{' '}
          <a href="mailto:bugtishop@gmail.com" className="text-primary underline underline-offset-4">bugtishop@gmail.com</a>.
        </p>
      </main>
    </div>
  );
};

export default DeleteAccount;

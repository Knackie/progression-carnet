import type { Metadata } from 'next';
import Link from 'next/link';
import DeleteAccount from '@/components/DeleteAccount';
import Logo from '@/components/Logo';

export const metadata: Metadata = {
  title: 'Supprimer mon compte | Carnet de Progression',
  description: 'Supprimer son compte Carnet de Progression et toutes les données associées.',
};

// Google Play demande une page web publique, utilisable même sans l'application installée.
export default function DeleteAccountPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-950 dark:via-blue-950 dark:to-purple-950">
      <header className="bg-white dark:bg-gray-900 shadow-md border-b dark:border-gray-800">
        <nav className="max-w-4xl mx-auto px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <Link href="/" aria-label="Accueil" className="hover:opacity-80 transition">
            <Logo size={36} />
          </Link>
          <Link href="/profile" className="text-sm font-semibold text-purple-700 dark:text-purple-300 hover:underline">
            Profil
          </Link>
        </nav>
      </header>

      <article className="max-w-4xl mx-auto px-4 sm:px-8 py-8 sm:py-16">
        <div className="space-y-6 bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 p-6 sm:p-10 text-gray-700 dark:text-gray-300 leading-relaxed">
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white">Supprimer mon compte</h1>
          <p>
            La suppression efface votre compte Carnet de Progression, votre profil, vos matchs et entraînements,
            vos parties d’échecs et vos suggestions. Rien n’est conservé dans le carnet, et rien ne peut être récupéré ensuite.
          </p>

          <DeleteAccount />

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Vous ne pouvez plus vous connecter ?</h2>
            <p>
              Écrivez à{' '}
              <a
                className="text-purple-700 dark:text-purple-300 underline"
                href="mailto:mathieudreyer1@gmail.com?subject=Suppression%20de%20mon%20compte%20Carnet%20de%20Progression"
              >
                mathieudreyer1@gmail.com
              </a>{' '}
              depuis l’adresse de votre compte.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}

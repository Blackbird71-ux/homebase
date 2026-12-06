import { requireSession } from '@/lib/auth-helpers'
import { prisma } from '@/lib/prisma'
import { contactForClient } from '@/lib/contact-access'
import { ContactsClient } from './ContactsClient'
import { PageHero } from '@/components/shared/PageHero'

export default async function ContactsPage() {
  const user = await requireSession()

  const contacts = await prisma.householdContact.findMany({
    where: { familyId: user.familyId },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  })
  // Locked contacts arrive without their details until unlocked with the PIN
  const safeContacts = await Promise.all(contacts.map((c) => contactForClient(c, user.id)))

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="px-6 pt-4">
        <PageHero title="Contacts" subtitle="Family address book for doctors, schools, tradespeople, and more." />
      </div>
      <div className="flex-1 overflow-y-auto p-6 pt-4">
        <ContactsClient
          initialContacts={safeContacts.map((c) => ({
            ...c,
            createdAt: c.createdAt.toISOString(),
            updatedAt: c.updatedAt.toISOString(),
          }))}
        />
      </div>
    </div>
  )
}

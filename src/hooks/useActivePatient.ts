import { useClinicalStore } from '@/app/state/useClinicalStore'

export function useActivePatient() {
  const patientsToday = useClinicalStore((state) => state.patientsToday)
  const activePatientId = useClinicalStore((state) => state.activePatientId)

  return patientsToday.find((patient) => patient.id === activePatientId)
}

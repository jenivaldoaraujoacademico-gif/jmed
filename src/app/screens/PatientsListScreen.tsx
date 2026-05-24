import { useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import PatientRow from '@/components/PatientRow'
import { getPatientRoute } from '@/utils/patientFlow'

export default function PatientsListScreen() {
  const navigate = useNavigate()
  const patientsToday = useClinicalStore((state) => state.patientsToday)
  const setActivePatient = useClinicalStore((state) => state.setActivePatient)

  return (
    <div className="screen">
      <div className="stack">
        <h1 className="screen-title">Pacientes</h1>

        {patientsToday.map((patient) => (
          <PatientRow
            key={patient.id}
            patient={patient}
            onClick={() => {
              setActivePatient(patient.id)
              navigate(getPatientRoute(patient))
            }}
          />
        ))}

        <button type="button" className="secondary-button" onClick={() => navigate('/nova-paciente')}>
          Adicionar paciente
        </button>

        <button type="button" className="ghost-button" onClick={() => navigate('/')}>
          Voltar
        </button>
      </div>
    </div>
  )
}

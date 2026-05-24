import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'

export default function PatientsEntryScreen() {
  const navigate = useNavigate()
  const addPatient = useClinicalStore((state) => state.addPatient)
  const patientsToday = useClinicalStore((state) => state.patientsToday)
  const resetPatientsOfDay = useClinicalStore((state) => state.resetPatientsOfDay)
  const [name, setName] = useState('')
  const [bed, setBed] = useState('')

  function handleAdd() {
    if (!name.trim() || !bed.trim()) return
    addPatient(name, bed)
    setName('')
    setBed('')
  }

  return (
    <div className="screen">
      <div className="stack">
        <h1 className="screen-title">Pacientes do dia</h1>

        <input
          className="simple-input"
          placeholder="Nome da paciente"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />

        <input
          className="simple-input"
          placeholder="Leito"
          value={bed}
          onChange={(event) => setBed(event.target.value)}
        />

        <button type="button" className="main-button" onClick={handleAdd}>
          Adicionar paciente
        </button>

        {patientsToday.length ? (
          <>
            <button type="button" className="secondary-button" onClick={() => navigate('/pacientes')}>
              Ver pacientes cadastradas
            </button>

            <button type="button" className="ghost-button" onClick={resetPatientsOfDay}>
              Limpar lista do dia
            </button>
          </>
        ) : null}
      </div>
    </div>
  )
}

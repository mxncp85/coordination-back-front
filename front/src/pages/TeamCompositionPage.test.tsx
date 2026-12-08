// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createMockTeamApi } from '../services/teamApi';
import { TeamCompositionPage } from './TeamCompositionPage';

afterEach(cleanup);

const section = (title: RegExp) => screen.getByRole('heading', { name: title }).closest('section')!;
const availableSection = () => section(/Aventuriers disponibles/);
const teamSection = () => section(/^Équipe \(/);
const listedNames = (el: HTMLElement) =>
  within(el)
    .queryAllByRole('listitem')
    .map((li) => li.querySelector('.team-list__name')?.firstChild?.textContent);

async function renderPage() {
  render(<TeamCompositionPage api={createMockTeamApi()} />);
  await screen.findByText('Aria');
}

function add(name: string) {
  const row = within(availableSection()).getByText(name).closest('li')!;
  fireEvent.click(within(row).getByRole('button', { name: 'Ajouter' }));
}

const validateButton = () => screen.getByRole('button', { name: "Valider l'équipe" });

describe('TeamCompositionPage — ticket #46', () => {
  it('ne propose que les aventuriers disponibles sur toute la période', async () => {
    await renderPage();
    expect(listedNames(availableSection())).toEqual(['Aria', 'Bor', 'Cael', 'Fenn']);
  });

  it('équipe vide : Tq « — » et validation impossible', async () => {
    await renderPage();
    expect(within(teamSection()).getByText("Aucun membre dans l'équipe.")).toBeTruthy();
    expect(screen.getByTestId('quest-success').textContent).toBe('—');
    expect(validateButton().hasAttribute('disabled')).toBe(true);
  });

  it('ajout / retrait mettent l’équipe à jour immédiatement', async () => {
    await renderPage();
    add('Aria');
    add('Cael');
    expect(listedNames(teamSection())).toEqual(['Aria', 'Cael']);
    expect(listedNames(availableSection())).toEqual(['Bor', 'Fenn']);
    expect(screen.getByTestId('quest-success').textContent).toBe('80,0 %');

    fireEvent.click(screen.getByRole('button', { name: 'Retirer Cael' }));
    expect(listedNames(teamSection())).toEqual(['Aria']);
    expect(listedNames(availableSection())).toEqual(['Bor', 'Cael', 'Fenn']);
  });

  it('une équipe incomplète ne peut pas être validée', async () => {
    await renderPage();
    add('Aria');
    add('Cael');
    expect(screen.getByText(/il manque : Soigneur/)).toBeTruthy();
    expect(validateButton().hasAttribute('disabled')).toBe(true);
  });

  it('après validation, la quête a le statut « Équipe validée » et l’équipe est verrouillée', async () => {
    await renderPage();
    add('Aria');
    add('Bor');
    add('Cael');
    expect(screen.getByText('Tous les profils requis sont couverts.')).toBeTruthy();
    expect(screen.getByTestId('quest-success').textContent).toBe('74,7 %');
    expect(screen.getByTestId('cost-ratio').textContent).toBe('33,4 %');

    fireEvent.click(validateButton());

    expect(await screen.findByRole('status')).toBeTruthy();
    expect(document.querySelector('.status-badge')?.textContent).toBe('Équipe validée');
    expect(screen.queryByText('Aventuriers disponibles')).toBeNull();
    expect(screen.queryByRole('button', { name: /Retirer/ })).toBeNull();
    expect(screen.queryByRole('button', { name: "Valider l'équipe" })).toBeNull();
  });

  it('la 2ᵉ quête exclut Fenn (engagé) et exige guerrier + éclaireur', async () => {
    await renderPage();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
    await screen.findByText('Elya');

    expect(listedNames(availableSection())).toEqual(['Aria', 'Bor', 'Cael', 'Dorn', 'Elya']);
    add('Dorn');
    expect(screen.getByText(/il manque : Éclaireur/)).toBeTruthy();
    add('Elya');
    expect(validateButton().hasAttribute('disabled')).toBe(false);
  });
});

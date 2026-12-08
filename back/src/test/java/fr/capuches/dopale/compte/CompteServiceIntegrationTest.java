package fr.capuches.dopale.compte;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import fr.capuches.dopale.api.model.TypeTransaction;
import fr.capuches.dopale.commun.exception.ConflitMetierException;

// Exécute les vraies requêtes SQL sur un PostgreSQL jetable (Docker doit être lancé).
// Chaque test est annulé à la fin (@Transactional), la base reste vide entre deux tests.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@Testcontainers
@Transactional
class CompteServiceIntegrationTest {

	@Container
	@ServiceConnection
	static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17-alpine");

	@Autowired
	private CompteService compteService;

	@Autowired
	private TransactionRepository transactionRepository;

	private TransactionEntity creditLe(String instantUtc, String libelle) {
		TransactionEntity transaction = TransactionEntity.credit(100, libelle, TypeTransaction.MANUEL);
		ReflectionTestUtils.setField(transaction, "dateTransaction", OffsetDateTime.parse(instantUtc));
		return transactionRepository.save(transaction);
	}

	private List<String> libellesDu(LocalDate from, LocalDate to) {
		return compteService.lister(null, from, to, null, PageRequest.of(0, 20)).getContent().stream()
				.map(TransactionEntity::getLibelle)
				.toList();
	}

	@Test
	void lesBornesDeDatesSuiventLeFuseauDeParis() {
		// le 19/11 à Paris (UTC+1) va du 18/11 23:00 UTC au 19/11 22:59:59 UTC
		creditLe("2026-11-18T22:59:59Z", "18 à 23h59 Paris");
		creditLe("2026-11-18T23:30:00Z", "19 à 00h30 Paris");
		creditLe("2026-11-19T22:59:59Z", "19 à 23h59 Paris");
		creditLe("2026-11-19T23:00:00Z", "20 à 00h00 Paris");

		LocalDate le19 = LocalDate.of(2026, 11, 19);

		assertThat(libellesDu(le19, le19))
				.containsExactlyInAnyOrder("19 à 00h30 Paris", "19 à 23h59 Paris");
		assertThat(libellesDu(le19, null))
				.containsExactlyInAnyOrder("19 à 00h30 Paris", "19 à 23h59 Paris", "20 à 00h00 Paris");
		assertThat(libellesDu(null, le19))
				.containsExactlyInAnyOrder("18 à 23h59 Paris", "19 à 00h30 Paris", "19 à 23h59 Paris");
	}

	@Test
	void filtreParType() {
		transactionRepository.save(TransactionEntity.credit(1000, "Don", TypeTransaction.MANUEL));
		transactionRepository.save(TransactionEntity.debit(300, "Achat : Arc", TypeTransaction.ACHAT));

		var achats = compteService.lister(TypeTransaction.ACHAT, null, null, null, PageRequest.of(0, 20));

		assertThat(achats.getContent()).extracting(TransactionEntity::getLibelle).containsExactly("Achat : Arc");
	}

	@Test
	void soldeEtRetraitManuel() {
		compteService.saisirManuellement(1000, true, "Don du roi");
		compteService.saisirManuellement(400, false, "Loyer");

		assertThat(compteService.solde()).isEqualTo(600);
		assertThatThrownBy(() -> compteService.saisirManuellement(601, false, "Trop cher"))
				.isInstanceOf(ConflitMetierException.class);
		assertThat(compteService.solde()).isEqualTo(600);
	}
}

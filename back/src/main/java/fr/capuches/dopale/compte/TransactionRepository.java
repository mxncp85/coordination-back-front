package fr.capuches.dopale.compte;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface TransactionRepository
		extends JpaRepository<TransactionEntity, Long>, JpaSpecificationExecutor<TransactionEntity> {

	@Query("select coalesce(sum(t.montantBronze), 0) from TransactionEntity t")
	long calculerSolde();

	// Bloque les autres écritures jusqu'à la fin de la transaction : deux débits simultanés
	// ne peuvent pas lire le même solde et passer tous les deux. Les lectures ne sont pas bloquées.
	@Modifying
	@Query(value = "LOCK TABLE transaction_compte IN EXCLUSIVE MODE", nativeQuery = true)
	void verrouiller();
}

import { storage } from '../storage';
import { PriceAlert, LegoSet, InsertNotification } from '@shared/schema';
import { eq, gt, lt, and } from 'drizzle-orm';
import { priceAlerts, legoSets } from '@shared/schema';

/**
 * Service that monitors price changes and triggers alerts
 * This would typically be run on a schedule (e.g., daily or hourly)
 */
export class PriceMonitoringService {
  /**
   * Check all active price alerts and trigger notifications if conditions are met
   */
  async checkAllPriceAlerts(): Promise<number> {
    // Get all active price alerts
    const allAlerts = await storage.getAllActivePriceAlerts();
    
    console.log(`Checking ${allAlerts.length} active price alerts`);
    
    let triggeredCount = 0;
    
    // Check each alert
    for (const alert of allAlerts) {
      try {
        const triggered = await this.checkPriceAlert(alert);
        if (triggered) {
          triggeredCount++;
        }
      } catch (error) {
        console.error(`Error checking price alert ${alert.id}:`, error);
      }
    }
    
    console.log(`Triggered ${triggeredCount} price alerts`);
    return triggeredCount;
  }
  
  /**
   * Check if a specific price alert has been triggered
   * @param alert The price alert to check
   * @returns true if the alert was triggered, false otherwise
   */
  async checkPriceAlert(alert: PriceAlert): Promise<boolean> {
    try {
      // Get the current set data
      const set = await storage.getLegoSet(alert.setId);
      
      if (!set) {
        console.error(`Set ${alert.setId} not found for alert ${alert.id}`);
        return false;
      }
      
      // Check if the alert is triggered based on its type
      let isTriggered = false;
      let message = '';
      
      switch (alert.alertType) {
        case 'above':
          isTriggered = set.currentValue >= alert.targetPrice;
          message = `${set.name} has increased to ${set.currentValue.toFixed(2)} USD, above your target of ${alert.targetPrice.toFixed(2)} USD.`;
          break;
        
        case 'below':
          isTriggered = set.currentValue <= alert.targetPrice;
          message = `${set.name} has decreased to ${set.currentValue.toFixed(2)} USD, below your target of ${alert.targetPrice.toFixed(2)} USD.`;
          break;
        
        case 'percentage_increase':
          if (alert.percentage && alert.lastTriggered) {
            // Get the previous value from the time the alert was last triggered or created
            const previousValue = set.currentValue / (1 + alert.percentage / 100);
            const percentageChange = ((set.currentValue - previousValue) / previousValue) * 100;
            
            isTriggered = percentageChange >= alert.percentage;
            message = `${set.name} has increased by ${percentageChange.toFixed(2)}% to ${set.currentValue.toFixed(2)} USD.`;
          } else if (alert.percentage) {
            // If never triggered before, use retail price as the baseline
            const percentageChange = ((set.currentValue - set.retailPrice) / set.retailPrice) * 100;
            
            isTriggered = percentageChange >= alert.percentage;
            message = `${set.name} has increased by ${percentageChange.toFixed(2)}% from retail price to ${set.currentValue.toFixed(2)} USD.`;
          }
          break;
        
        case 'percentage_decrease':
          if (alert.percentage && alert.lastTriggered) {
            // Get the previous value from the time the alert was last triggered or created
            const previousValue = set.currentValue / (1 - alert.percentage / 100);
            const percentageChange = ((previousValue - set.currentValue) / previousValue) * 100;
            
            isTriggered = percentageChange >= alert.percentage;
            message = `${set.name} has decreased by ${percentageChange.toFixed(2)}% to ${set.currentValue.toFixed(2)} USD.`;
          } else if (alert.percentage) {
            // If never triggered before, use retail price as the baseline
            const percentageChange = ((set.retailPrice - set.currentValue) / set.retailPrice) * 100;
            
            isTriggered = percentageChange >= alert.percentage;
            message = `${set.name} has decreased by ${percentageChange.toFixed(2)}% from retail price to ${set.currentValue.toFixed(2)} USD.`;
          }
          break;
        
        default:
          console.error(`Unknown alert type: ${alert.alertType}`);
          return false;
      }
      
      // If triggered, create a notification and update the alert
      if (isTriggered) {
        await this.createAlertNotification(alert, set, message);
        
        // Update the alert's last triggered timestamp
        await storage.updatePriceAlert(alert.id, {
          lastTriggered: new Date()
        });
        
        return true;
      }
      
      return false;
    } catch (error) {
      console.error(`Error checking price alert ${alert.id}:`, error);
      return false;
    }
  }
  
  /**
   * Create a notification for a triggered price alert
   * @param alert The triggered price alert
   * @param set The LEGO set that triggered the alert
   * @param message The notification message
   */
  async createAlertNotification(alert: PriceAlert, set: LegoSet, message: string): Promise<void> {
    try {
      const notification: InsertNotification = {
        userId: alert.userId,
        title: `Price Alert: ${set.name}`,
        message,
        type: 'price_alert',
        relatedId: set.id,
        relatedType: 'set',
        metadata: {
          setNumber: set.setNumber,
          alertId: alert.id,
          imageUrl: set.imageUrl,
          currentValue: set.currentValue,
          targetPrice: alert.targetPrice,
          alertType: alert.alertType
        }
      };
      
      await storage.createNotification(notification);
    } catch (error) {
      console.error(`Error creating notification for alert ${alert.id}:`, error);
    }
  }
  
  /**
   * Update set prices from external APIs and check alerts
   * This would typically be run on a schedule (e.g., daily)
   */
  async updatePricesAndCheckAlerts(): Promise<void> {
    try {
      // In a real implementation, this would fetch current prices from external APIs
      // For this example, we'll just use a simple simulation
      const sets = await storage.getLegoSets();
      
      for (const set of sets) {
        try {
          // Simulate a random price change (-5% to +5%)
          const percentageChange = (Math.random() * 10) - 5;
          const newValue = set.currentValue * (1 + percentageChange / 100);
          
          // Update the set's current value
          await storage.updateLegoSet(set.id, {
            currentValue: newValue
          });
          
          console.log(`Updated ${set.name} price: ${set.currentValue.toFixed(2)} -> ${newValue.toFixed(2)}`);
        } catch (error) {
          console.error(`Error updating price for set ${set.id}:`, error);
        }
      }
      
      // After updating prices, check all alerts
      await this.checkAllPriceAlerts();
    } catch (error) {
      console.error('Error updating prices and checking alerts:', error);
    }
  }
}

// Export a singleton instance
export const priceMonitoringService = new PriceMonitoringService();
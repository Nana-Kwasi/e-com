import React, { useState, useEffect } from 'react';
import { BarChart3, Download, Filter, Table } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { OrderService } from '../services/orderService';
import { Order } from '../types';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';

interface ReportTableData {
  orderId: string;
  date: Date;
  amount: number;
  status: string;
  paymentStatus: string;
  productNames: string;
  customerName?: string;
}

const Reports: React.FC = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [tableData, setTableData] = useState<ReportTableData[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [filtersApplied, setFiltersApplied] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadOrders();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const allOrders = await OrderService.getOrdersBySeller(user!.id);
      setOrders(allOrders);
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    if (!startDate || !endDate) {
      alert('Please select both start date and end date');
      return;
    }

    let filtered = orders.filter(order => {
      const orderDate = new Date(order.createdAt);
      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999); // Include the entire end date

      // Date filter
      if (orderDate < start || orderDate > end) {
        return false;
      }

      // Status filter
      if (statusFilter !== 'all' && order.status !== statusFilter) {
        return false;
      }

      return true;
    });

    // Convert to table data
    const tableDataArray: ReportTableData[] = filtered.map(order => {
      const productNames = order.products
        .map(item => `${item.product.title} (x${item.quantity})`)
        .join(', ');
      
      return {
        orderId: order.orderId || order.id,
        date: order.createdAt,
        amount: order.totalAmount,
        status: order.status,
        paymentStatus: order.paymentStatus,
        productNames: productNames,
      };
    });

    setTableData(tableDataArray);
    setFiltersApplied(true);
  };

  const downloadPDF = () => {
    if (tableData.length === 0) {
      alert('Please apply filters first to generate a report');
      return;
    }

    const formatCurrency = (amount: number) => {
      return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(amount);
    };

    const formatDate = (date: Date) => {
      return new Date(date).toLocaleDateString();
    };

    const getStatusLabel = (status: string) => {
      const statusMap: Record<string, string> = {
        order_received: '📦 Order Received',
        processing: '⏳ Processing',
        on_the_way: '🚚 On the Way',
        delivered: '✅ Delivered',
        cancelled: '❌ Cancelled',
      };
      return statusMap[status] || status;
    };

    const totalAmount = tableData.reduce((sum, row) => sum + row.amount, 0);
    const totalOrders = tableData.length;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Sales Report</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            h1 { color: #333; }
            .report-info { margin: 20px 0; padding: 15px; background: #f5f5f5; border-radius: 5px; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
            th { background-color: #4a5568; color: white; font-weight: bold; }
            tr:nth-child(even) { background-color: #f9f9f9; }
            .summary { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin: 20px 0; }
            .summary-card { border: 1px solid #ddd; padding: 15px; border-radius: 5px; background: #f8f9fa; }
            .summary-card h3 { margin: 0 0 10px 0; color: #666; font-size: 14px; }
            .summary-card p { margin: 0; font-size: 24px; font-weight: bold; color: #333; }
          </style>
        </head>
        <body>
          <h1>Sales Report</h1>
          <div class="report-info">
            <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
            <p><strong>Date Range:</strong> ${formatDate(new Date(startDate))} to ${formatDate(new Date(endDate))}</p>
            <p><strong>Status Filter:</strong> ${statusFilter === 'all' ? 'All Statuses' : getStatusLabel(statusFilter)}</p>
          </div>
          
          <div class="summary">
            <div class="summary-card">
              <h3>Total Orders</h3>
              <p>${totalOrders}</p>
            </div>
            <div class="summary-card">
              <h3>Total Revenue</h3>
              <p>${formatCurrency(totalAmount)}</p>
            </div>
          </div>

          <h2>Order Details</h2>
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Date</th>
                <th>Products</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Payment Status</th>
              </tr>
            </thead>
            <tbody>
              ${tableData.map(row => `
                <tr>
                  <td>${row.orderId}</td>
                  <td>${formatDate(row.date)}</td>
                  <td>${row.productNames}</td>
                  <td>${formatCurrency(row.amount)}</td>
                  <td>${getStatusLabel(row.status)}</td>
                  <td>${row.paymentStatus === 'completed' ? '✅ Paid' : '⏳ Pending'}</td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr style="background-color: #e2e8f0; font-weight: bold;">
                <td colspan="3">Total</td>
                <td>${formatCurrency(totalAmount)}</td>
                <td colspan="2">${totalOrders} Orders</td>
              </tr>
            </tfoot>
          </table>
        </body>
      </html>
    `;

    // Create blob and download
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `amansan shop Report.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    // Also open print dialog
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      setTimeout(() => {
        printWindow.print();
      }, 250);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(amount);
  };

  const getStatusLabel = (status: string) => {
    const statusMap: Record<string, string> = {
      order_received: '📦 Order Received',
      processing: '⏳ Processing',
      on_the_way: '🚚 On the Way',
      delivered: '✅ Delivered',
      cancelled: '❌ Cancelled',
    };
    return statusMap[status] || status;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-8 w-8" />
          <h1 className="text-3xl font-bold">Reports & Analytics</h1>
        </div>
        <Button onClick={downloadPDF} disabled={!filtersApplied || tableData.length === 0}>
          <Download className="h-4 w-4 mr-2" />
          Download as PDF
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Label>Start Date *</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label>End Date *</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Status Filter</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="order_received">📦 Order Received</SelectItem>
                  <SelectItem value="processing">⏳ Processing</SelectItem>
                  <SelectItem value="on_the_way">🚚 On the Way</SelectItem>
                  <SelectItem value="delivered">✅ Delivered</SelectItem>
                  <SelectItem value="cancelled">❌ Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button onClick={applyFilters} className="w-full">
                Apply Filter
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {filtersApplied && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Table className="h-5 w-5" />
              Report Data ({tableData.length} {tableData.length === 1 ? 'Order' : 'Orders'})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {tableData.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No orders found matching the selected filters.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b bg-muted">
                      <th className="p-3 text-left font-semibold">Order ID</th>
                      <th className="p-3 text-left font-semibold">Date</th>
                      <th className="p-3 text-left font-semibold">Products</th>
                      <th className="p-3 text-left font-semibold">Amount</th>
                      <th className="p-3 text-left font-semibold">Status</th>
                      <th className="p-3 text-left font-semibold">Payment Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableData.map((row, index) => (
                      <tr key={index} className="border-b hover:bg-muted/50">
                        <td className="p-3 font-mono text-sm">{row.orderId}</td>
                        <td className="p-3">{new Date(row.date).toLocaleDateString()}</td>
                        <td className="p-3 text-sm max-w-xs truncate" title={row.productNames}>
                          {row.productNames}
                        </td>
                        <td className="p-3 font-semibold">{formatCurrency(row.amount)}</td>
                        <td className="p-3">{getStatusLabel(row.status)}</td>
                        <td className="p-3">
                          <Badge variant={row.paymentStatus === 'completed' ? 'default' : 'outline'}>
                            {row.paymentStatus === 'completed' ? '✅ Paid' : '⏳ Pending'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t bg-muted font-bold">
                      <td className="p-3" colSpan={3}>Total</td>
                      <td className="p-3">{formatCurrency(tableData.reduce((sum, row) => sum + row.amount, 0))}</td>
                      <td className="p-3" colSpan={2}>{tableData.length} Orders</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!filtersApplied && (
        <Card>
          <CardContent className="p-12 text-center">
            <BarChart3 className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Select date range and status filter, then click "Apply Filter" to generate report</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Reports;

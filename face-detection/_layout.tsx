import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { AlertCircle, ArrowLeft, Brain, Camera, Clock, FileImage, History, Info, Trash2, Upload, XCircle } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type Prediction = {
  predicted_emotion: string;
  confidence: number;
  top_predictions: {
    label: string;
    confidence: number;
  }[];
};

type AttendanceStatus = 'hadir' | 'tidak_hadir' | 'error' | null;

type HistoryItem = {
  id: string;
  timestamp: Date;
  imageUri: string;
  emotion: string;
  confidence: number;
  attendanceStatus: AttendanceStatus;
};

const EmotionDetectionApp = () => {
  const [currentPage, setCurrentPage] = useState('splash');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [predictionResult, setPredictionResult] = useState<Prediction | null>(null);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  // API Configuration
  const API_BASE_URL = 'http://192.168.80.85:5000';

  // Load history saat app dimulai
  useEffect(() => {
    loadHistory();
  }, []);

  // Fungsi untuk load history dari AsyncStorage
  const loadHistory = async () => {
    try {
      const savedHistory = await AsyncStorage.getItem('emotionHistory');
      if (savedHistory) {
        const parsedHistory = JSON.parse(savedHistory).map((item: any) => ({
          ...item,
          timestamp: new Date(item.timestamp)
        }));
        setHistory(parsedHistory);
      }
    } catch (error) {
      console.error('Error loading history:', error);
    }
  };

  // Fungsi untuk save history ke AsyncStorage
  const saveHistory = async (newHistory: HistoryItem[]) => {
    try {
      await AsyncStorage.setItem('emotionHistory', JSON.stringify(newHistory));
    } catch (error) {
      console.error('Error saving history:', error);
    }
  };

  // Fungsi untuk menambah item ke history
  const addToHistory = (prediction: Prediction, status: AttendanceStatus) => {
    const newItem: HistoryItem = {
      id: Date.now().toString(),
      timestamp: new Date(),
      imageUri: selectedImage!,
      emotion: prediction.predicted_emotion,
      confidence: prediction.confidence,
      attendanceStatus: status,
    };

    const updatedHistory = [newItem, ...history].slice(0, 50); // Batasi 50 item terbaru
    setHistory(updatedHistory);
    saveHistory(updatedHistory);
  };

  // Fungsi untuk hapus item dari history
  const removeFromHistory = (id: string) => {
    const updatedHistory = history.filter(item => item.id !== id);
    setHistory(updatedHistory);
    saveHistory(updatedHistory);
  };

  // Fungsi untuk clear all history
  const clearHistory = () => {
    Alert.alert(
      'Hapus Semua Riwayat',
      'Apakah Anda yakin ingin menghapus semua riwayat?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            setHistory([]);
            saveHistory([]);
          }
        }
      ]
    );
  };

  // Fungsi untuk format tanggal
  const formatDate = (date: Date) => {
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const predictEmotion = async (imageUri: string): Promise<Prediction> => {
    try {
      // Create FormData to send image
      const formData = new FormData();
      
      // Add image file to FormData
      formData.append('file', {
        uri: imageUri,
        type: 'image/jpeg',
        name: 'image.jpg',
      } as any);

      console.log('Sending request to:', `${API_BASE_URL}/predict`);
      
      const response = await fetch(`${API_BASE_URL}/predict`, {
        method: 'POST',
        // Remove Content-Type header - let React Native set it automatically for FormData
        headers: {
          'Accept': 'application/json',
        },
        body: formData,
      });

      console.log('Response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error:', errorText);
        throw new Error(`API Error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      console.log('API Response:', data);
      
      // Transform API response to match expected format
      const prediction: Prediction = {
        predicted_emotion: data.predicted_emotion || data.emotion || 'unknown',
        confidence: data.confidence || 0,
        top_predictions: data.top_predictions || [
          { 
            label: data.predicted_emotion || data.emotion || 'unknown', 
            confidence: data.confidence || 0 
          }
        ]
      };

      return prediction;
    } catch (error) {
      console.error('Error calling prediction API:', error);
      throw error;
    }
  };

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'We need camera roll permissions to make this work!');
      return false;
    }
    return true;
  };

  const handleImageUpload = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8, // Reduced quality for faster upload
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
        setPredictionResult(null);
        setAttendanceStatus(null);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleCameraUpload = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    const cameraPermission = await ImagePicker.requestCameraPermissionsAsync();
    if (cameraPermission.status !== 'granted') {
      Alert.alert('Permission required', 'We need camera permissions to make this work!');
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8, // Reduced quality for faster upload
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
        setPredictionResult(null);
        setAttendanceStatus(null);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const handleDetection = async () => {
    if (!selectedImage) return;

    setIsLoading(true);

    try {
      console.log('Starting emotion detection...');
      const result = await predictEmotion(selectedImage);
      
      setPredictionResult(result);

      // Determine attendance status based on confidence
      let status: AttendanceStatus;
      if (result.confidence > 0) {
        status = 'hadir';
      } else {
        status = 'tidak_hadir';
      }
      
      setAttendanceStatus(status);
      
      // Tambahkan ke history
      addToHistory(result, status);

      setCurrentPage('result');
    } catch (error) {
      console.error('Error during prediction:', error);
      setAttendanceStatus('error');
      
      // Show error alert with more details
      Alert.alert(
        'Error',
        'Failed to detect emotion. Please check:\n' +
        '• Internet connection\n' +
        '• API server is running\n' +
        '• Image format is supported\n\n' +
        'Error: ' + (error as Error).message,
        [
          {
            text: 'Try Again',
            onPress: () => {
              setAttendanceStatus(null);
              setPredictionResult(null);
            }
          },
          {
            text: 'Cancel',
            style: 'cancel'
          }
        ]
      );
    } finally {
      setIsLoading(false);
    }
  };

  const resetDetection = () => {
    setSelectedImage(null);
    setPredictionResult(null);
    setAttendanceStatus(null);
    setCurrentPage('classification');
  };

  // SplashScreen
  const SplashScreen = () => (
    <View style={styles.splashContainer}>
      <View style={styles.splashContent}>
        <View style={styles.logoContainer}>
          <Brain size={64} color="white" />
        </View>
        <Text style={styles.appTitle}>FaceCam</Text>
        <Text style={styles.appSubtitle}>Deteksi Ekspresi Wajah</Text>
        <TouchableOpacity
          onPress={() => setCurrentPage('menu')}
          style={styles.startButton}
        >
          <Text style={styles.startButtonText}>Mulai Aplikasi</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // MenuScreen
  const MenuScreen = () => (
    <View style={styles.menuContainer}>
      <View style={styles.menuContent}>
        <View style={styles.menuHeader}>
          <Text style={styles.menuTitle}>Menu Utama</Text>
          <Text style={styles.menuSubtitle}>Pilih fitur yang ingin Anda gunakan</Text>
        </View>

        <View style={styles.menuOptions}>
          <TouchableOpacity
            onPress={() => setCurrentPage('classification')}
            style={styles.menuOption}
          >
            <View style={styles.menuOptionIcon}>
              <FileImage size={32} color="white" />
            </View>
            <View style={styles.menuOptionText}>
              <Text style={styles.menuOptionTitle}>Klasifikasi</Text>
              <Text style={styles.menuOptionSubtitle}>Deteksi wajah dari gambar</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setCurrentPage('history')}
            style={styles.menuOption}
          >
            <View style={[styles.menuOptionIcon, { backgroundColor: '#f59e0b' }]}>
              <History size={32} color="white" />
            </View>
            <View style={styles.menuOptionText}>
              <Text style={styles.menuOptionTitle}>Riwayat</Text>
              <Text style={styles.menuOptionSubtitle}>Lihat riwayat deteksi wajah</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setCurrentPage('about')}
            style={styles.menuOption}
          >
            <View style={[styles.menuOptionIcon, { backgroundColor: '#10b981' }]}>
              <Info size={32} color="white" />
            </View>
            <View style={styles.menuOptionText}>
              <Text style={styles.menuOptionTitle}>Informasi</Text>
              <Text style={styles.menuOptionSubtitle}>Tentang aplikasi ini</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  // History Screen
  const HistoryScreen = () => (
    <View style={styles.historyContainer}>
      <View style={styles.historyHeader}>
        <TouchableOpacity 
          onPress={() => setCurrentPage('menu')}
          style={styles.backButton}
        >
          <ArrowLeft size={24} color="#4b5563" />
        </TouchableOpacity>
        <Text style={styles.historyTitle}>Riwayat Deteksi</Text>
        {history.length > 0 && (
          <TouchableOpacity 
            onPress={clearHistory}
            style={styles.clearButton}
          >
            <Trash2 size={20} color="#ef4444" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.historyContent}>
        {history.length === 0 ? (
          <View style={styles.emptyHistoryContainer}>
            <History size={64} color="#9ca3af" />
            <Text style={styles.emptyHistoryText}>Belum ada riwayat deteksi</Text>
            <Text style={styles.emptyHistorySubtext}>Mulai deteksi emosi untuk melihat riwayat</Text>
          </View>
        ) : (
          <View style={styles.historyList}>
            {history.map((item) => (
              <View key={item.id} style={styles.historyItem}>
                <Image source={{ uri: item.imageUri }} style={styles.historyItemImage} />
                <View style={styles.historyItemContent}>
                  <View style={styles.historyItemHeader}>
                    <Text style={styles.historyItemEmotion}>{item.emotion}</Text>
                    <TouchableOpacity
                      onPress={() => removeFromHistory(item.id)}
                      style={styles.removeButton}
                    >
                      <XCircle size={16} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.historyItemDetails}>
                    <Text style={styles.historyItemConfidence}>
                      Akurasi: {item.confidence.toFixed(1)}%
                    </Text>
                    <View style={[
                      
                      
                    ]}>
                      <Text style={[
                        
                        
                      ]}>
                        
                      </Text>
                    </View>
                  </View>
                  <View style={styles.historyItemTimestamp}>
                    <Clock size={12} color="#6b7280" />
                    <Text style={styles.historyItemTimestampText}>
                      {formatDate(item.timestamp)}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );

  // About Screen
  const AboutScreen = () => (
    <ScrollView style={styles.aboutContainer}>
      <View style={styles.aboutContent}>
        <View style={styles.aboutHeader}>
          <TouchableOpacity 
            onPress={() => setCurrentPage('menu')}
            style={styles.backButton}
          >
            <ArrowLeft size={24} color="#4b5563" />
          </TouchableOpacity>
          <Text style={styles.aboutTitle}>Tentang Aplikasi</Text>
        </View>

        <View style={styles.aboutSections}>
          <View style={styles.aboutSection}>
            <Text style={styles.aboutSectionTitle}>Tentang Wajah</Text>
            <Text style={styles.aboutSectionText}>
              Aplikasi ini menggunakan teknologi AI untuk mendeteksi ekspresi wajah. 
              Sistem dapat mengenali 7 jenis ekspresi wajah: senang, sedih, marah, terkejut, takut, jijik, dan netral.
            </Text>
          </View>

          <View style={styles.aboutSection}>
            <Text style={styles.aboutSectionTitle}>Fitur Utama</Text>
            <View style={styles.featureList}>
              <View style={styles.featureItem}>
                <View style={styles.featureBullet} />
                <Text style={styles.featureText}>Deteksi ekspresi wajah real-time dengan akurasi tinggi</Text>
              </View>
              <View style={styles.featureItem}>
                <View style={styles.featureBullet} />
                <Text style={styles.featureText}>Interface yang mudah digunakan</Text>
              </View>
              <View style={styles.featureItem}>
                <View style={styles.featureBullet} />
                <Text style={styles.featureText}>Hasil analisis yang detail dan akurat</Text>
              </View>
              <View style={styles.featureItem}>
                <View style={styles.featureBullet} />
                <Text style={styles.featureText}>Riwayat deteksi tersimpan secara lokal</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );

  // Classification Screen
  const ClassificationScreen = () => (
    <View style={styles.classificationContainer}>
      <View style={styles.classificationContent}>
        <View style={styles.classificationHeader}>
          <TouchableOpacity 
            onPress={() => setCurrentPage('menu')}
            style={styles.backButton}
          >
            <ArrowLeft size={24} color="#4b5563" />
          </TouchableOpacity>
          <Text style={styles.classificationTitle}>Klasifikasi Ekspresi Wajah</Text>
        </View>

        <View style={styles.classificationCard}>
          {/* Image Display Area */}
          <View style={styles.imageContainer}>
            {selectedImage ? (
              <View style={styles.selectedImageContainer}>
                <Image 
                  source={{ uri: selectedImage }} 
                  style={styles.selectedImage}
                />
                <TouchableOpacity
                  onPress={resetDetection}
                  style={styles.removeImageButton}
                >
                  <XCircle size={20} color="white" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.placeholderContainer}>
                <FileImage size={64} color="#9ca3af" />
                <Text style={styles.placeholderText}>Pilih gambar untuk deteksi wajah</Text>
                <Text style={styles.placeholderSubtext}>Format: JPG, PNG, JPEG</Text>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <View style={styles.buttonRow}>
              <TouchableOpacity 
                onPress={handleImageUpload}
                style={[styles.actionButton, styles.uploadButton]}
              >
                <Upload size={20} color="white" />
                <Text style={styles.actionButtonText}>Unggah Gambar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                onPress={handleCameraUpload}
                style={[styles.actionButton, styles.cameraButton]}
              >
                <Camera size={20} color="white" />
                <Text style={styles.actionButtonText}>Kamera</Text>
              </TouchableOpacity>
            </View>

            {selectedImage && (
              <TouchableOpacity
                onPress={handleDetection}
                disabled={isLoading}
                style={[styles.detectButton, isLoading && styles.detectButtonDisabled]}
              >
                {isLoading ? (
                  <>
                    <View style={styles.loadingSpinner} />
                    <Text style={styles.detectButtonText}>Mendeteksi...</Text>
                  </>
                ) : (
                  <>
                    <AlertCircle size={20} color="white" />
                    <Text style={styles.detectButtonText}>Deteksi Wajah</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </View>
  );

  // Result Screen
  const ResultScreen = () => (
    <ScrollView style={styles.resultContainer}>
      <View style={styles.resultHeader}>
        <TouchableOpacity 
          onPress={() => setCurrentPage('classification')}
          style={styles.backButtonWhite}
        >
          <ArrowLeft size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.resultTitle}>Hasil Klasifikasi</Text>
      </View>

      <View style={styles.resultContent}>
        {/* Image Display */}
        {selectedImage && (
          <View style={styles.twibbonFrame}>
            <Image 
              source={{ uri: selectedImage }} 
              style={styles.twibbonImage}
              resizeMode="cover"
            />
          
            <View style={styles.twibbonOverlay}>
            <Text style={styles.twibbonText}>Hasil Analisis</Text>
          </View>
          </View>

        )}

        {predictionResult && (
          <View style={styles.resultSections}>
          {/* Attendance Status 
            <View style={[
              styles.attendanceStatus,
              attendanceStatus === 'hadir' ? styles.attendanceStatusPresent : styles.attendanceStatusAbsent
            ]}>
              {attendanceStatus === 'hadir' ? (
                <CheckCircle size={32} color="#16a34a" />
              ) : (
                <XCircle size={32} color="#dc2626" />
              )}
              <View style={styles.attendanceStatusText}>
                <Text style={[
                  styles.attendanceStatusTitle,
                  attendanceStatus === 'hadir' ? styles.attendanceStatusTitlePresent : styles.attendanceStatusTitleAbsent
                ]}>
                  {attendanceStatus === 'hadir' ? 'HADIR' : 'TIDAK HADIR'}
                </Text>
              </View>
            </View> */}

            {/* Emotion Results */}
            <View style={styles.emotionResults}>
              <Text style={styles.emotionResultsTitle}>Detail Klasifikasi</Text>
              <View style={styles.emotionResultsContent}>
                <View style={styles.emotionResultRow}>
                  <Text style={styles.emotionResultLabel}>Hasil Klasifikasi:</Text>
                  <Text style={styles.emotionResultValue}>
                    {predictionResult.predicted_emotion}
                  </Text>
                </View>
                <View style={styles.emotionResultRow}>
                  <Text style={styles.emotionResultLabel}>Akurasi:</Text>
                  <Text style={styles.emotionResultValue}>
                    {predictionResult.confidence.toFixed(1)}%
                  </Text>
                </View>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.resultButtons}>
              <TouchableOpacity
                onPress={() => setCurrentPage('classification')}
                style={styles.resultButton}
              >
                <Text style={styles.resultButtonText}>Deteksi Lagi</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setCurrentPage('menu')}
                style={[styles.resultButton, styles.resultButtonSecondary]}
              >
                <Text style={styles.resultButtonText}>Menu Utama</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );

  // Page Router
  const renderPage = () => {
    switch(currentPage) {
      case 'splash':
        return <SplashScreen />;
      case 'menu':
        return <MenuScreen />;
      case 'about':
        return <AboutScreen />;
      case 'classification':
        return <ClassificationScreen />;
      case 'result':
        return <ResultScreen />;
      case 'history':
        return <HistoryScreen />;
      default:
        return <SplashScreen />;
    }
  };

  return (
    <View style={styles.container}>
      {renderPage()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // Splash Screen Styles
  splashContainer: {
    flex: 1,
    backgroundColor: '#7c3aed',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  splashContent: {
    alignItems: 'center',
  },
  logoContainer: {
    width: 128,
    height: 128,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
  },
  appTitle: {
    fontSize: 36,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 16,
  },
  appSubtitle: {
    fontSize: 18,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 32,
  },
  startButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 16,
  },
  startButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  // Menu Screen Styles
  menuContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
    padding: 16,
  },
  menuContent: {
    maxWidth: 400,
    alignSelf: 'center',
    flex: 1,
  },
  menuHeader: {
    alignItems: 'center',
    marginBottom: 48,
    paddingTop: 32,
  },
  menuTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  menuSubtitle: {
    fontSize: 16,
    color: '#6b7280',
  },
  menuOptions: {
    gap: 24,
  },
  menuOption: {
    backgroundColor: 'white',
    padding: 24,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  menuOptionIcon: {
    width: 64,
    height: 64,
    backgroundColor: '#7c3aed',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  menuOptionText: {
    flex: 1,
  },
  menuOptionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  menuOptionSubtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  // About Screen Styles
  aboutContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  aboutContent: {
    maxWidth: 400,
    alignSelf: 'center',
    padding: 16,
  },
  aboutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
    paddingTop: 16,
  },
  backButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(107, 114, 128, 0.1)',
    marginRight: 12,
  },
  backButtonWhite: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginRight: 12,
  },
  aboutTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  aboutSections: {
    gap: 24,
  },
  aboutSection: {
    backgroundColor: 'white',
    padding: 24,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  aboutSectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  aboutSectionText: {
    fontSize: 16,
    color: '#6b7280',
    lineHeight: 24,
  },
  featureList: {
    gap: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  featureBullet: {
    width: 8,
    height: 8,
    backgroundColor: '#3b82f6',
    borderRadius: 4,
    marginTop: 8,
    marginRight: 12,
  },
  featureText: {
    fontSize: 16,
    color: '#6b7280',
    lineHeight: 24,
    flex: 1,
  },
  // Classification Screen Styles
  classificationContainer: {
    flex: 1,
    backgroundColor: '#eff6ff',
    padding: 16,
  },
  classificationContent: {
    maxWidth: 400,
    alignSelf: 'center',
    flex: 1,
  },
  classificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
    paddingTop: 16,
  },
  classificationTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  classificationCard: {
    backgroundColor: 'white',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  imageContainer: {
    marginBottom: 24,
  },
  selectedImageContainer: {
    position: 'relative',
  },
  selectedImage: {
    width: '100%',
    height: 256,
    borderRadius: 16,
    borderWidth: 4,
    borderColor: '#e5e7eb',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#ef4444',
    borderRadius: 20,
    padding: 8,
  },
  placeholderContainer: {
    borderWidth: 2,
    borderColor: '#d1d5db',
    borderStyle: 'dashed',
    borderRadius: 16,
    padding: 48,
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  placeholderText: {
    fontSize: 18,
    color: '#6b7280',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  placeholderSubtext: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
  },
  actionButtons: {
    gap: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadButton: {
    backgroundColor: '#7c3aed',
  },
  cameraButton: {
    backgroundColor: '#10b981',
  },
  actionButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  detectButton: {
    backgroundColor: '#f97316',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  detectButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  detectButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingSpinner: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: 'white',
    borderTopColor: 'transparent',
    borderRadius: 10,
  },
  // Result Screen Styles
  resultContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  resultHeader: {
    backgroundColor: '#4b5563',
    padding: 16,
    paddingTop: 32,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
  },
  resultContent: {
    backgroundColor: 'white',
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
  },
  resultImageContainer: {
    position: 'relative',
    marginBottom: 24,
  },
  resultImage: {
  width: '100%',
  height: undefined,          
  aspectRatio: 1,             
  borderRadius: 16,
  resizeMode: 'contain',      
  borderWidth: 4,
  borderColor: '#e5e7eb',
},
  twibbonFrame: {
  width: '100%',
  aspectRatio: 1, // agar persegi
  borderWidth: 6,
  borderColor: '#7c3aed', // ungu terang, bisa diganti
  borderRadius: 24,
  overflow: 'hidden',
  position: 'relative',
  backgroundColor: '#f3f4f6', // abu muda latar
  marginBottom: 24,
},

twibbonImage: {
  width: '100%',
  height: '100%',
  borderRadius: 24,
},

twibbonOverlay: {
  position: 'absolute',
  bottom: 8,
  right: 8,
  backgroundColor: 'rgba(0, 0, 0, 0.6)',
  paddingHorizontal: 8,
  paddingVertical: 4,
  borderRadius: 8,
},

twibbonText: {
  color: 'white',
  fontSize: 12,
  fontWeight: 'bold',
},

logoPcr: {
  position: 'absolute',
  top: 8,
  right: 8,
  width: 40,
  height: 40,
  backgroundColor: 'white',
  borderRadius: 8,
  padding: 4,
  zIndex: 10,
},


  resultImageOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  resultImageLabel: {
    color: 'white',
    fontSize: 12,
  },
  resultSections: {
    gap: 16,
  },
  attendanceStatus: {
    padding: 24,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 2,
  },
  attendanceStatusPresent: {
    backgroundColor: '#dcfce7',
    borderColor: '#bbf7d0',
  },
  attendanceStatusAbsent: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  attendanceStatusText: {
    flex: 1,
  },
  attendanceStatusTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  attendanceStatusTitlePresent: {
    color: '#166534',
  },
  attendanceStatusTitleAbsent: {
    color: '#991b1b',
  },
  attendanceStatusSubtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  emotionResults: {
    backgroundColor: '#eff6ff',
    padding: 24,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#dbeafe',
  },
  emotionResultsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e3a8a',
    marginBottom: 16,
  },
  emotionResultsContent: {
    gap: 12,
  },
  emotionResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emotionResultLabel: {
    fontSize: 16,
    color: '#1e40af',
    fontWeight: '500',
  },
  emotionResultValue: {
    fontSize: 18,
    color: '#1e3a8a',
    fontWeight: 'bold',
    textTransform: 'capitalize',
  },
  resultButtons: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 16,
  },
  resultButton: {
    flex: 1,
    backgroundColor: '#7c3aed',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  resultButtonSecondary: {
    backgroundColor: '#6b7280',
  },
  resultButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  topPredictions: {
    backgroundColor: '#f0f9ff',
    padding: 24,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#bae6fd',
  },
  topPredictionsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0c4a6e',
    marginBottom: 16,
  },
  topPredictionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'white',
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e0f2fe',
  },
  topPredictionLabel: {
    fontSize: 16,
    color: '#0369a1',
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  topPredictionValue: {
    fontSize: 16,
    color: '#0c4a6e',
    fontWeight: 'bold',
  },
  historyContainer: {
  flex: 1,
  backgroundColor: '#f8fafc',
},
historyHeader: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingHorizontal: 16,
  paddingTop: 16,
  paddingBottom: 16,
  backgroundColor: 'white',
  borderBottomWidth: 1,
  borderBottomColor: '#e5e7eb',
},
historyTitle: {
  fontSize: 24,
  fontWeight: 'bold',
  color: '#1f2937',
  flex: 1,
  marginLeft: 12,
},
clearButton: {
  padding: 8,
  borderRadius: 20,
  backgroundColor: 'rgba(239, 68, 68, 0.1)',
},
historyContent: {
  flex: 1,
  padding: 16,
},
emptyHistoryContainer: {
  flex: 1,
  justifyContent: 'center',
  alignItems: 'center',
  paddingVertical: 64,
},
emptyHistoryText: {
  fontSize: 18,
  color: '#6b7280',
  fontWeight: '600',
  marginTop: 16,
  textAlign: 'center',
},
emptyHistorySubtext: {
  fontSize: 14,
  color: '#9ca3af',
  marginTop: 8,
  textAlign: 'center',
},
historyList: {
  gap: 16,
},
historyItem: {
  backgroundColor: 'white',
  borderRadius: 16,
  padding: 16,
  flexDirection: 'row',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 4,
  elevation: 2,
},
historyItemImage: {
  width: 80,
  height: 80,
  borderRadius: 12,
  marginRight: 16,
},
historyItemContent: {
  flex: 1,
},
historyItemHeader: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 8,
},
historyItemEmotion: {
  fontSize: 18,
  fontWeight: 'bold',
  color: '#1f2937',
  textTransform: 'capitalize',
},
removeButton: {
  padding: 4,
  borderRadius: 12,
  backgroundColor: 'rgba(239, 68, 68, 0.1)',
},
historyItemDetails: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 8,
},
historyItemConfidence: {
  fontSize: 14,
  color: '#6b7280',
  fontWeight: '500',
},
historyItemStatus: {
  paddingHorizontal: 12,
  paddingVertical: 4,
  borderRadius: 12,
  borderWidth: 1,
},
historyItemStatusPresent: {
  backgroundColor: '#dcfce7',
  borderColor: '#16a34a',
},
historyItemStatusAbsent: {
  backgroundColor: '#fef2f2',
  borderColor: '#dc2626',
},
historyItemStatusText: {
  fontSize: 12,
  fontWeight: 'bold',
},
historyItemStatusTextPresent: {
  color: '#166534',
},
historyItemStatusTextAbsent: {
  color: '#991b1b',
},
historyItemTimestamp: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
},
historyItemTimestampText: {
  fontSize: 12,
  color: '#6b7280',
}
});

export default EmotionDetectionApp;